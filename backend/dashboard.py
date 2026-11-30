"""The dashboard's figures, worked out here so every screen shows the same numbers."""

from collections.abc import Sequence
from datetime import date

from fastapi import APIRouter
from sqlalchemy import Connection, Row, select

from backend import activities as activities_section
from backend import clock
from backend.db import DB, activities, deals
from backend.deals import STAGES, expected_cents, is_open, to_dollars

router = APIRouter(prefix="/api", tags=["dashboard"])

CHART_MONTHS = 6
# The funnel's steps, New to Won. Lost doesn't count as a stage reached.
FUNNEL_STAGES = [stage for stage in STAGES if stage["key"] != "lost"]
_RANK = {stage["key"]: rank for rank, stage in enumerate(FUNNEL_STAGES)}


def month_starts(today: date, count: int = CHART_MONTHS) -> list[date]:
    """The first day of this month and the months before it, oldest first."""
    starts = []
    year, month = today.year, today.month
    for _ in range(count):
        starts.append(date(year, month, 1))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    return starts[::-1]


def furthest_rank(current_stage: str, history: list[str]) -> int:
    """The furthest funnel step a deal reached: its current stage and every stage in its
    stage changes. Every deal reaches New, even one created straight into Lost."""
    stages = [current_stage, *history]
    return max([_RANK[stage] for stage in stages if stage in _RANK], default=0)


def share(value: int, previous: int) -> int | None:
    """The percentage of the previous step's value carried on, rounded half up."""
    if previous == 0:
        return None
    return (value * 200 + previous) // (2 * previous)


def funnel(all_deals: Sequence[Row], history: dict[int, list[str]]) -> list[dict]:
    reached = [furthest_rank(deal.stage, history.get(deal.id, [])) for deal in all_deals]
    steps = []
    for rank, stage in enumerate(FUNNEL_STAGES):
        values = [deal.value for deal, furthest in zip(all_deals, reached) if furthest >= rank]
        step = {"stage": stage["key"], "label": stage["label"], "value": sum(values), "count": len(values)}
        step["share"] = None if rank == 0 else share(step["value"], steps[-1]["value"])
        steps.append(step)
    return steps


def month_results(all_deals: Sequence[Row], start: date) -> dict:
    """Revenue and the number of deals won and lost in the month that begins on `start`."""

    def closed_in_month(stage: str) -> list[Row]:
        return [
            deal
            for deal in all_deals
            if deal.stage == stage
            and deal.close_date is not None
            and (deal.close_date.year, deal.close_date.month) == (start.year, start.month)
        ]

    won, lost = closed_in_month("won"), closed_in_month("lost")
    return {
        "month": start.strftime("%Y-%m"),
        "revenue": sum(deal.value for deal in won),
        "won": len(won),
        "lost": len(lost),
    }


def headline(months: list[dict], all_deals: Sequence[Row]) -> dict:
    """This month and last month from the chart, and the open pipeline as it stands."""
    this_month, last_month = months[-1], months[-2]
    open_deals = [deal for deal in all_deals if is_open(deal.stage)]
    return {
        "revenue_this_month": this_month["revenue"],
        "won_this_month": this_month["won"],
        "revenue_last_month": last_month["revenue"],
        "won_last_month": last_month["won"],
        "open_value": sum(deal.value for deal in open_deals),
        "open_count": len(open_deals),
        "open_expected": to_dollars(sum(expected_cents(deal.value, deal.probability) for deal in open_deals)),
    }


def _stage_history(conn: Connection) -> dict[int, list[str]]:
    """Every stage each deal has been moved from or to."""
    history: dict[int, list[str]] = {}
    for deal_id, from_stage, to_stage in conn.execute(
        select(activities.c.deal_id, activities.c.from_stage, activities.c.to_stage).where(
            activities.c.type == "stage_change"
        )
    ):
        history.setdefault(deal_id, []).extend([from_stage, to_stage])
    return history


@router.get("/dashboard")
def dashboard(db: DB) -> dict:
    today = clock.today()
    with db.connect() as conn:
        all_deals = conn.execute(
            select(deals.c.id, deals.c.stage, deals.c.value, deals.c.probability, deals.c.close_date)
        ).all()
        months = [month_results(all_deals, start) for start in month_starts(today)]
        return {
            "headline": headline(months, all_deals),
            "months": months,
            "funnel": funnel(all_deals, _stage_history(conn)),
            "follow_ups": activities_section.follow_ups(conn, today),
            "recent": activities_section.latest_entries(conn, 10),
        }
