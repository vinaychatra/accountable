"""The pipeline board: deals by stage in board order, their totals, and moving a card."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import Connection, Row, select, update

from backend import clock
from backend.db import DB, deals
from backend.deals import (
    BOARD_ORDER,
    STAGES,
    Stage,
    change_stage,
    expected_cents,
    get_row,
    is_open,
    list_deals,
    position_between,
    renumber_column,
    to_dollars,
)

router = APIRouter(prefix="/api", tags=["pipeline"])

STALE_BOARD = "The board changed. It has been refreshed."


def totals(items: list[dict]) -> dict:
    """Count, value and expected revenue. Expected revenue adds cents and rounds once."""
    cents = sum(expected_cents(item["value"], item["probability"]) for item in items)
    return {"count": len(items), "value": sum(item["value"] for item in items), "expected": to_dollars(cents)}


def build_pipeline(conn: Connection) -> dict:
    all_deals = list_deals(conn, order=BOARD_ORDER)
    columns = []
    for stage in STAGES:
        items = [deal for deal in all_deals if deal["stage"] == stage["key"]]
        columns.append(
            {"stage": stage["key"], "label": stage["label"], "open": stage["open"], **totals(items), "deals": items}
        )
    board = totals([deal for deal in all_deals if is_open(deal["stage"])])
    return {"columns": columns, "board": board}


@router.get("/pipeline")
def pipeline(db: DB) -> dict:
    with db.connect() as conn:
        return build_pipeline(conn)


class Move(BaseModel):
    """The column a card was dropped in, and the cards above and below it, if any."""

    stage: Stage
    before_id: int | None = None
    after_id: int | None = None


def _neighbour(conn: Connection, neighbour_id: int | None, deal_id: int, stage: str) -> Row | None:
    if neighbour_id is None:
        return None
    row = conn.execute(select(deals.c.id, deals.c.stage, deals.c.position).where(deals.c.id == neighbour_id)).first()
    if neighbour_id == deal_id or row is None or row.stage != stage:
        raise HTTPException(status_code=409, detail=STALE_BOARD)
    return row


def _position_between_neighbours(conn: Connection, body: Move, deal_id: int) -> float | None:
    above = _neighbour(conn, body.before_id, deal_id, body.stage)
    below = _neighbour(conn, body.after_id, deal_id, body.stage)
    if above is not None and below is not None and (above.position, above.id) >= (below.position, below.id):
        raise HTTPException(status_code=409, detail=STALE_BOARD)
    return position_between(above and above.position, below and below.position)


def _drop_position(conn: Connection, body: Move, deal_id: int) -> float:
    position = _position_between_neighbours(conn, body, deal_id)
    if position is None:
        renumber_column(conn, body.stage)
        position = _position_between_neighbours(conn, body, deal_id)
        # Renumbered neighbours are at least a whole position apart, so there's always room now.
        assert position is not None
    return position


@router.post("/deals/{deal_id}/move")
def move_deal(deal_id: int, body: Move, db: DB) -> dict:
    with db.begin() as conn:
        deal = get_row(conn, deal_id)
        position = _drop_position(conn, body, deal_id)
        if body.stage != deal.stage:
            # A drag always uses the usual probability; Won and Lost get today as the close date.
            keep_date = deal.close_date if is_open(body.stage) else None
            change_stage(conn, deal, body.stage, close_date=keep_date, position=position)
        else:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position, updated_at=clock.now()))
        return build_pipeline(conn)
