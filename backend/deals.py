"""Deals: the routes, and the rules for stages, probabilities, expected revenue,
late deals and the order of cards on the board."""

from datetime import date, datetime
from typing import Literal, TypedDict

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field
from sqlalchemy import Connection, Row, delete, func, insert, select, update

from backend import activities as activities_section
from backend import clock
from backend.db import DB, activities, contacts, deals, exists, insert_row, organizations
from backend.errors import FieldErrors, Name, OptionalDate, missing_link, not_found

router = APIRouter(prefix="/api/deals", tags=["deals"])

# Rules ---------------------------------------------------------------------------------


class StageRules(TypedDict):
    key: str
    label: str
    probability: int  # the usual probability for a deal at this stage
    open: bool


# The stage order everywhere: columns, funnel, pickers and sorting.
STAGES: list[StageRules] = [
    {"key": "new", "label": "New", "probability": 10, "open": True},
    {"key": "qualified", "label": "Qualified", "probability": 25, "open": True},
    {"key": "proposal", "label": "Proposal", "probability": 50, "open": True},
    {"key": "negotiation", "label": "Negotiation", "probability": 75, "open": True},
    {"key": "won", "label": "Won", "probability": 100, "open": False},
    {"key": "lost", "label": "Lost", "probability": 0, "open": False},
]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
_STAGE = {stage["key"]: stage for stage in STAGES}
STAGE_KEYS = [stage["key"] for stage in STAGES]
OPEN_STAGES = [stage["key"] for stage in STAGES if stage["open"]]

# Two positions closer than this are renumbered rather than split again.
MIN_GAP = 1e-6


def stage_label(stage: str) -> str:
    return _STAGE[stage]["label"]


def usual_probability(stage: str) -> int:
    return _STAGE[stage]["probability"]


def is_open(stage: str) -> bool:
    return _STAGE[stage]["open"]


def expected_cents(value: int, probability: int) -> int:
    """A deal's expected revenue, exactly, in cents: dollars times percent."""
    return value * probability


def to_dollars(cents: int) -> int:
    """Rounds cents to whole dollars, half up. Totals add the cents first and round once."""
    return (cents + 50) // 100


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    return is_open(stage) and close_date is not None and close_date < today


def stage_values(stage: str, today: date, probability: int | None = None, close_date: date | None = None) -> dict:
    """The stage, probability and close date a deal gets at a stage.

    The probability is the one given, or the stage's usual one; always 100 for Won and 0 for Lost.
    A won or lost deal with no close date gets today.
    """
    if stage == "won":
        probability = 100
    elif stage == "lost":
        probability = 0
    elif probability is None:
        probability = usual_probability(stage)
    if not is_open(stage) and close_date is None:
        close_date = today
    return {"stage": stage, "probability": probability, "close_date": close_date}


def position_above(below: float | None) -> float:
    """A position above the card at `below`, or the first position in an empty column."""
    return 1.0 if below is None else below - 1.0


def position_between(above: float | None, below: float | None) -> float | None:
    """A position between two neighbours, or None when they're too close and the column needs renumbering."""
    if above is None:
        return position_above(below)
    if below is None:
        return above + 1.0
    if below - above < MIN_GAP:
        return None
    return (above + below) / 2


def top_position(conn: Connection, stage: str) -> float:
    lowest = conn.execute(select(func.min(deals.c.position)).where(deals.c.stage == stage)).scalar()
    return position_above(lowest)


def renumber_column(conn: Connection, stage: str) -> None:
    """Positions 1, 2, 3 and so on, in the column's current order."""
    ids = conn.execute(
        select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    ).scalars()
    for number, deal_id in enumerate(list(ids), start=1):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=float(number)))


def change_stage(
    conn: Connection,
    deal: Row,
    to_stage: str,
    *,
    probability: int | None = None,
    close_date: date | None = None,
    position: float | None = None,
) -> None:
    """Moves a deal to another stage by the stage rules, and adds the "Moved from" entry.

    Without a position, the deal goes to the top of its new column.
    """
    now = clock.now()
    values = stage_values(to_stage, now.date(), probability, close_date)
    values["position"] = top_position(conn, to_stage) if position is None else position
    conn.execute(update(deals).where(deals.c.id == deal.id).values(**values, updated_at=now))
    record_stage_change(conn, deal.id, deal.stage, to_stage, now)


def record_stage_change(conn: Connection, deal_id: int, from_stage: str, to_stage: str, at: datetime) -> None:
    """Adds the "Moved from" entry to the deal's timeline."""
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal_id,
            description=f"Moved from {stage_label(from_stage)} to {stage_label(to_stage)}",
            occurred_at=at,
            from_stage=from_stage,
            to_stage=to_stage,
            follow_up_done=False,
            created_at=at,
            updated_at=at,
        )
    )


# Reading deals -------------------------------------------------------------------------

_DEALS_WITH_NAMES = select(
    deals,
    organizations.c.name.label("organization_name"),
    contacts.c.name.label("contact_name"),
).select_from(
    deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
        contacts, deals.c.contact_id == contacts.c.id
    )
)
BY_NAME = (func.lower(deals.c.name), deals.c.id)
BOARD_ORDER = (deals.c.position, deals.c.id)


def deal_dict(row: Row, today: date) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "stage": row.stage,
        "value": row.value,
        "probability": row.probability,
        "expected": to_dollars(expected_cents(row.value, row.probability)),
        "close_date": row.close_date,
        "is_late": is_late(row.stage, row.close_date, today),
        "position": row.position,
        "organization": None
        if row.organization_id is None
        else {"id": row.organization_id, "name": row.organization_name},
        "contact": None if row.contact_id is None else {"id": row.contact_id, "name": row.contact_name},
    }


def list_deals(conn: Connection, *conditions, order=BY_NAME) -> list[dict]:
    rows = conn.execute(_DEALS_WITH_NAMES.where(*conditions).order_by(*order))
    today = clock.today()
    return [deal_dict(row, today) for row in rows]


def get_row(conn: Connection, deal_id: int) -> Row:
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).first()
    if row is None:
        raise not_found("deal")
    return row


# Routes --------------------------------------------------------------------------------


class DealIn(BaseModel):
    name: Name
    organization_id: int | None = None
    contact_id: int | None = None
    stage: Stage = "new"
    value: int = Field(0, ge=0, le=1_000_000_000)
    probability: int | None = Field(None, ge=0, le=100)
    close_date: OptionalDate = None


def _check_links(conn: Connection, body: DealIn) -> None:
    problems = {}
    if body.organization_id is not None and not exists(conn, organizations, body.organization_id):
        problems["organization_id"] = missing_link("organization")
    if body.contact_id is not None and not exists(conn, contacts, body.contact_id):
        problems["contact_id"] = missing_link("contact")
    if problems:
        raise FieldErrors(problems)


def _get_dict(conn: Connection, deal_id: int) -> dict:
    found = list_deals(conn, deals.c.id == deal_id)
    if not found:
        raise not_found("deal")
    return found[0]


@router.get("")
def all_deals(db: DB) -> list[dict]:
    with db.connect() as conn:
        return list_deals(conn)


@router.post("", status_code=201)
def create_deal(body: DealIn, db: DB) -> dict:
    with db.begin() as conn:
        _check_links(conn, body)
        now = clock.now()
        values = stage_values(body.stage, now.date(), body.probability, body.close_date)
        new_id = insert_row(
            conn,
            deals,
            name=body.name,
            organization_id=body.organization_id,
            contact_id=body.contact_id,
            value=body.value,
            position=top_position(conn, body.stage),
            created_at=now,
            updated_at=now,
            **values,
        )
        return _get_dict(conn, new_id)


@router.get("/{deal_id}")
def one_deal(deal_id: int, db: DB) -> dict:
    with db.connect() as conn:
        deal = _get_dict(conn, deal_id)
        deal["timeline"] = activities_section.deal_timeline(conn, deal_id)
        return deal


def _update_in_same_stage(conn: Connection, deal: Row, body: DealIn, today: date) -> None:
    if not is_open(deal.stage) and body.close_date is None:
        raise FieldErrors({"close_date": "A won or lost deal needs a close date."})
    # A probability set by hand is kept until the stage changes, even when none is sent.
    probability = deal.probability if body.probability is None else body.probability
    values = stage_values(deal.stage, today, probability, body.close_date)
    conn.execute(update(deals).where(deals.c.id == deal.id).values(**values))


@router.put("/{deal_id}")
def update_deal(deal_id: int, body: DealIn, db: DB) -> dict:
    with db.begin() as conn:
        deal = get_row(conn, deal_id)
        _check_links(conn, body)
        now = clock.now()
        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(
                name=body.name,
                organization_id=body.organization_id,
                contact_id=body.contact_id,
                value=body.value,
                updated_at=now,
            )
        )
        if body.stage != deal.stage:
            change_stage(conn, deal, body.stage, probability=body.probability, close_date=body.close_date)
        else:
            _update_in_same_stage(conn, deal, body, now.date())
        return _get_dict(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int, db: DB) -> Response:
    with db.begin() as conn:
        get_row(conn, deal_id)
        conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
        conn.execute(delete(deals).where(deals.c.id == deal_id))
    return Response(status_code=204)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: int, db: DB) -> dict:
    with db.connect() as conn:
        get_row(conn, deal_id)
        count = conn.execute(
            select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
        ).scalar()
        return {"activities": count}
