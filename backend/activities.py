"""Activities: notes, calls and emails logged on a contact or a deal, their follow-ups,
and the timelines that list them with the stage changes."""

from datetime import date, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import Connection, Row, delete, or_, select, update

from backend import clock
from backend.db import DB, activities, contacts, deals, exists, insert_row
from backend.errors import Description, FieldErrors, OptionalDate, missing_link, not_found

router = APIRouter(prefix="/api/activities", tags=["activities"])

# Stage changes are a fourth type that only the app creates (see deals.change_stage).
ACTIVITY_TYPES = [
    {"key": "note", "label": "Note"},
    {"key": "call", "label": "Call"},
    {"key": "email", "label": "Email"},
]
ActivityType = Literal["note", "call", "email"]

UPCOMING_DAYS = 7
FUTURE_LEEWAY = timedelta(minutes=1)


# Rules ---------------------------------------------------------------------------------


def follow_up_state(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """Overdue before today, upcoming from today to 7 days ahead, later after that."""
    if follow_up_date is None:
        return None
    if done:
        return "done"
    if follow_up_date < today:
        return "overdue"
    if follow_up_date <= today + timedelta(days=UPCOMING_DAYS):
        return "upcoming"
    return "later"


# Timelines -----------------------------------------------------------------------------

_WITH_NAMES = select(
    activities,
    contacts.c.name.label("contact_name"),
    deals.c.name.label("deal_name"),
).select_from(
    activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
        deals, activities.c.deal_id == deals.c.id
    )
)
_NEWEST_FIRST = (activities.c.occurred_at.desc(), activities.c.id.desc())


def timeline_entry(row: Row, today: date) -> dict:
    """One timeline entry. `on` is the contact or deal it was logged on."""
    if row.deal_id is not None:
        on = {"kind": "deal", "id": row.deal_id, "name": row.deal_name}
    else:
        on = {"kind": "contact", "id": row.contact_id, "name": row.contact_name}
    return {
        "id": row.id,
        "type": row.type,
        "description": row.description,
        "occurred_at": row.occurred_at,
        "follow_up_date": row.follow_up_date,
        "follow_up_done": row.follow_up_done,
        "follow_up_state": follow_up_state(row.follow_up_date, row.follow_up_done, today),
        "from_stage": row.from_stage,
        "to_stage": row.to_stage,
        "on": on,
    }


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    rows = conn.execute(_WITH_NAMES.where(activities.c.deal_id == deal_id).order_by(*_NEWEST_FIRST))
    return [timeline_entry(row, clock.today()) for row in rows]


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """The contact's own activities, and every entry of the deals they're the main contact on."""
    query = _WITH_NAMES.where(or_(activities.c.contact_id == contact_id, deals.c.contact_id == contact_id)).order_by(
        *_NEWEST_FIRST
    )
    return [timeline_entry(row, clock.today()) for row in conn.execute(query)]


def latest_entries(conn: Connection, limit: int = 10) -> list[dict]:
    rows = conn.execute(_WITH_NAMES.order_by(*_NEWEST_FIRST).limit(limit))
    return [timeline_entry(row, clock.today()) for row in rows]


def follow_ups(conn: Connection, today: date) -> dict:
    """Overdue follow-ups, oldest first, and upcoming ones, soonest first."""
    query = _WITH_NAMES.where(
        activities.c.follow_up_date.is_not(None),
        activities.c.follow_up_done.is_(False),
        activities.c.follow_up_date <= today + timedelta(days=UPCOMING_DAYS),
    ).order_by(activities.c.follow_up_date, activities.c.id)
    result: dict[str, list] = {"overdue": [], "upcoming": []}
    for row in conn.execute(query):
        item = timeline_entry(row, today)
        item["days"] = (row.follow_up_date - today).days
        result[item["follow_up_state"]].append(item)
    return result


def last_activity_by_contact(conn: Connection) -> dict[int, datetime]:
    """The latest timeline entry for each contact, their deals' entries included."""
    latest: dict[int, datetime] = {}
    own = select(activities.c.contact_id, activities.c.occurred_at).where(activities.c.contact_id.is_not(None))
    on_deals = (
        select(deals.c.contact_id, activities.c.occurred_at)
        .join(deals, activities.c.deal_id == deals.c.id)
        .where(deals.c.contact_id.is_not(None))
    )
    for query in (own, on_deals):
        for contact_id, occurred_at in conn.execute(query):
            if contact_id not in latest or occurred_at > latest[contact_id]:
                latest[contact_id] = occurred_at
    return latest


def get_entry(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(_WITH_NAMES.where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("activity")
    return timeline_entry(row, clock.today())


# Routes --------------------------------------------------------------------------------


class ActivityIn(BaseModel):
    type: ActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: OptionalDate = None
    follow_up_done: bool = False


class ActivityUpdate(BaseModel):
    """The record an activity is on can't change, so contact_id and deal_id aren't here."""

    type: ActivityType
    description: Description
    occurred_at: datetime
    follow_up_date: OptionalDate = None
    follow_up_done: bool = False


class Done(BaseModel):
    done: bool


def _occurred_at_or_now(occurred_at: datetime | None) -> datetime:
    """Checked and stored as local time, which is what the clock and the browser use."""
    now = clock.now()
    if occurred_at is None:
        return now
    if occurred_at.tzinfo is not None:
        occurred_at = occurred_at.astimezone().replace(tzinfo=None)
    if occurred_at > now + FUTURE_LEEWAY:
        raise FieldErrors({"occurred_at": "This can't be in the future."})
    return occurred_at.replace(microsecond=0)


def _editable(conn: Connection, activity_id: int, action: str) -> Row:
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).first()
    if row is None:
        raise not_found("activity")
    if row.type == "stage_change":
        raise HTTPException(status_code=409, detail=f"Stage changes can't be {action}.")
    return row


def _check_link(conn: Connection, body: ActivityIn) -> None:
    """The activity must be on exactly one contact or deal, and it must exist."""
    if body.contact_id is not None and body.deal_id is None:
        if not exists(conn, contacts, body.contact_id):
            raise FieldErrors({"contact_id": missing_link("contact")})
    elif body.deal_id is not None and body.contact_id is None:
        if not exists(conn, deals, body.deal_id):
            raise FieldErrors({"deal_id": missing_link("deal")})
    else:
        raise HTTPException(status_code=422, detail="Log the activity on one contact or one deal.")


@router.post("", status_code=201)
def log_activity(body: ActivityIn, db: DB) -> dict:
    with db.begin() as conn:
        _check_link(conn, body)
        now = clock.now()
        new_id = insert_row(
            conn,
            activities,
            type=body.type,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            occurred_at=_occurred_at_or_now(body.occurred_at),
            follow_up_date=body.follow_up_date,
            follow_up_done=body.follow_up_done,
            created_at=now,
            updated_at=now,
        )
        return get_entry(conn, new_id)


@router.put("/{activity_id}")
def update_activity(activity_id: int, body: ActivityUpdate, db: DB) -> dict:
    with db.begin() as conn:
        _editable(conn, activity_id, "edited")
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(
                type=body.type,
                description=body.description,
                occurred_at=_occurred_at_or_now(body.occurred_at),
                follow_up_date=body.follow_up_date,
                follow_up_done=body.follow_up_done,
                updated_at=clock.now(),
            )
        )
        return get_entry(conn, activity_id)


@router.put("/{activity_id}/done")
def mark_done(activity_id: int, body: Done, db: DB) -> dict:
    with db.begin() as conn:
        _editable(conn, activity_id, "marked done")
        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(follow_up_done=body.done, updated_at=clock.now())
        )
        return get_entry(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int, db: DB) -> Response:
    with db.begin() as conn:
        _editable(conn, activity_id, "deleted on their own")
        conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)
