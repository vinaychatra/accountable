"""Organizations: the companies we do business with."""

from typing import Annotated

from fastapi import APIRouter, Response
from pydantic import BaseModel
from sqlalchemy import Connection, Row, delete, func, select, update

from backend import clock
from backend import contacts as contacts_section
from backend import deals as deals_section
from backend.db import DB, contacts, deals, insert_row, organizations
from backend.errors import Name, not_found, optional_text

router = APIRouter(prefix="/api/organizations", tags=["organizations"])

BY_NAME = (func.lower(organizations.c.name), organizations.c.id)


def organization_dict(row: Row) -> dict:
    return {
        "id": row.id,
        "name": row.name,
        "website": row.website,
        "industry": row.industry,
        "notes": row.notes,
    }


def _get_row(conn: Connection, organization_id: int) -> Row:
    row = conn.execute(select(organizations).where(organizations.c.id == organization_id)).first()
    if row is None:
        raise not_found("organization")
    return row


class OrganizationIn(BaseModel):
    name: Name
    website: Annotated[str | None, optional_text(500)] = None
    industry: Annotated[str | None, optional_text(200)] = None
    notes: Annotated[str | None, optional_text(10_000)] = None


def _contact_counts(conn: Connection) -> dict[int, int]:
    return dict(
        conn.execute(
            select(contacts.c.organization_id, func.count())
            .where(contacts.c.organization_id.is_not(None))
            .group_by(contacts.c.organization_id)
        ).all()
    )


def _open_deal_totals(conn: Connection) -> dict[int, tuple[int, int]]:
    """Each organization's open deal count and open value."""
    return {
        organization_id: (count, value)
        for organization_id, count, value in conn.execute(
            select(deals.c.organization_id, func.count(), func.sum(deals.c.value))
            .where(deals.c.organization_id.is_not(None), deals.c.stage.in_(deals_section.OPEN_STAGES))
            .group_by(deals.c.organization_id)
        )
    }


@router.get("")
def all_organizations(db: DB) -> list[dict]:
    """Every organization, with its contact count, open deal count and open pipeline value."""
    with db.connect() as conn:
        contact_counts = _contact_counts(conn)
        open_deal_totals = _open_deal_totals(conn)
        result = []
        for row in conn.execute(select(organizations).order_by(*BY_NAME)):
            item = organization_dict(row)
            open_deal_count, open_value = open_deal_totals.get(row.id, (0, 0))
            item.update(
                contact_count=contact_counts.get(row.id, 0), open_deal_count=open_deal_count, open_value=open_value
            )
            result.append(item)
        return result


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, db: DB) -> dict:
    with db.begin() as conn:
        now = clock.now()
        new_id = insert_row(conn, organizations, **body.model_dump(), created_at=now, updated_at=now)
        return organization_dict(_get_row(conn, new_id))


@router.get("/{organization_id}")
def one_organization(organization_id: int, db: DB) -> dict:
    with db.connect() as conn:
        item = organization_dict(_get_row(conn, organization_id))
        item["contacts"] = contacts_section.list_contacts(conn, contacts.c.organization_id == organization_id)
        item["deals"] = deals_section.list_deals(conn, deals.c.organization_id == organization_id)
        return item


@router.put("/{organization_id}")
def update_organization(organization_id: int, body: OrganizationIn, db: DB) -> dict:
    with db.begin() as conn:
        _get_row(conn, organization_id)
        conn.execute(
            update(organizations)
            .where(organizations.c.id == organization_id)
            .values(**body.model_dump(), updated_at=clock.now())
        )
        return organization_dict(_get_row(conn, organization_id))


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int, db: DB) -> Response:
    """Leaves its contacts and deals in place, with no organization."""
    with db.begin() as conn:
        _get_row(conn, organization_id)
        conn.execute(update(contacts).where(contacts.c.organization_id == organization_id).values(organization_id=None))
        conn.execute(update(deals).where(deals.c.organization_id == organization_id).values(organization_id=None))
        conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    return Response(status_code=204)


@router.get("/{organization_id}/delete-impact")
def organization_delete_impact(organization_id: int, db: DB) -> dict:
    with db.connect() as conn:
        _get_row(conn, organization_id)
        contact_count = conn.execute(
            select(func.count()).select_from(contacts).where(contacts.c.organization_id == organization_id)
        ).scalar()
        deal_count = conn.execute(
            select(func.count()).select_from(deals).where(deals.c.organization_id == organization_id)
        ).scalar()
        return {"contacts": contact_count, "deals": deal_count}
