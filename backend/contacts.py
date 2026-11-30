"""Contacts: the people we deal with, leads and customers included."""

from typing import Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel
from sqlalchemy import Connection, Row, delete, func, insert, select, update

from backend import activities as activities_section
from backend import clock
from backend import deals as deals_section
from backend.db import DB, activities, contacts, deals, organizations
from backend.errors import Email, FieldErrors, Name, missing_link, not_found, optional_text

router = APIRouter(prefix="/api/contacts", tags=["contacts"])

STATUSES = [
    {"key": "lead", "label": "Lead"},
    {"key": "qualified", "label": "Qualified"},
    {"key": "customer", "label": "Customer"},
]
Status = Literal["lead", "qualified", "customer"]

_CONTACTS_WITH_ORG = select(contacts, organizations.c.name.label("organization_name")).select_from(
    contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
)
BY_NAME = (func.lower(contacts.c.name), contacts.c.id)


def contact_dict(row: Row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "email": row.email,
        "phone": row.phone,
        "job_title": row.job_title,
        "status": row.status,
        "organization": None
        if row.organization_id is None
        else {"id": row.organization_id, "name": row.organization_name},
    }


def list_contacts(conn: Connection, *conditions) -> list[dict]:
    return [contact_dict(row) for row in conn.execute(_CONTACTS_WITH_ORG.where(*conditions).order_by(*BY_NAME))]


def _get_row(conn: Connection, contact_id: int) -> Row:
    row = conn.execute(_CONTACTS_WITH_ORG.where(contacts.c.id == contact_id)).first()
    if row is None:
        raise not_found("contact")
    return row


class ContactIn(BaseModel):
    name: Name
    email: Email = None
    phone: optional_text(100) = None
    job_title: optional_text(200) = None
    organization_id: int | None = None
    status: Status = "lead"


def _check_links(conn: Connection, body: ContactIn) -> None:
    if body.organization_id is not None and conn.execute(
        select(organizations.c.id).where(organizations.c.id == body.organization_id)
    ).first() is None:
        raise FieldErrors({"organization_id": missing_link("organization")})


@router.get("")
def all_contacts(db: DB) -> list[dict]:
    with db.connect() as conn:
        last = activities_section.last_activity_by_contact(conn)
        result = list_contacts(conn)
        for contact in result:
            contact["last_activity"] = last.get(contact["id"])
        return result


@router.post("", status_code=201)
def create_contact(body: ContactIn, db: DB) -> dict:
    with db.begin() as conn:
        _check_links(conn, body)
        now = clock.now()
        new_id = conn.execute(
            insert(contacts).values(**body.model_dump(), created_at=now, updated_at=now)
        ).inserted_primary_key[0]
        return contact_dict(_get_row(conn, new_id))


@router.get("/{contact_id}")
def one_contact(contact_id: int, db: DB) -> dict:
    with db.connect() as conn:
        contact = contact_dict(_get_row(conn, contact_id))
        contact["deals"] = deals_section.list_deals(conn, deals.c.contact_id == contact_id)
        contact["timeline"] = activities_section.contact_timeline(conn, contact_id)
        return contact


@router.put("/{contact_id}")
def update_contact(contact_id: int, body: ContactIn, db: DB) -> dict:
    with db.begin() as conn:
        _get_row(conn, contact_id)
        _check_links(conn, body)
        conn.execute(
            update(contacts).where(contacts.c.id == contact_id).values(**body.model_dump(), updated_at=clock.now())
        )
        return contact_dict(_get_row(conn, contact_id))


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, db: DB) -> Response:
    """Deletes their activities, and leaves the deals they're the main contact on with none."""
    with db.begin() as conn:
        _get_row(conn, contact_id)
        conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
        conn.execute(update(deals).where(deals.c.contact_id == contact_id).values(contact_id=None))
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: int, db: DB) -> dict:
    with db.connect() as conn:
        _get_row(conn, contact_id)
        activity_count = conn.execute(
            select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
        ).scalar()
        deal_count = conn.execute(
            select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)
        ).scalar()
        return {"activities": activity_count, "deals": deal_count}
