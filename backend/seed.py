"""The sample data, and the reset command (`npm run seed`).

The deals are the ones in docs/mockups/shared/mockup.js, so the app can be compared with
the mockups figure for figure. Every date is relative to the moment the data is written.
"""

import argparse
import calendar
import sys
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from pathlib import Path

from sqlalchemy import Connection, insert

from backend import clock, db
from backend.db import activities, contacts, deals, insert_row, organizations
from backend.deals import record_stage_change, stage_values

# Name, industry, website (as typed), notes
ORGANIZATIONS = [
    (
        "Brightwave Software",
        "Software",
        "brightwave.example",
        "Product company with about 200 staff. Buys on a yearly cycle, and Maya signs off anything technical.",
    ),
    (
        "Halden Manufacturing",
        "Manufacturing",
        "https://www.halden-mfg.example",
        "Two plants in the Midwest. Rolling out sensors line by line.",
    ),
    (
        "Northpine Health",
        "Healthcare",
        "northpinehealth.example",
        "Regional network of eight clinics. Security reviews take about three weeks.",
    ),
    (
        "Copperleaf Retail",
        "Retail",
        "www.copperleaf.example",
        "Forty stores and a growing online shop. Decisions go through Sofia's digital team.",
    ),
    (
        "Ridgeway Logistics",
        "Logistics",
        "https://ridgewaylogistics.example",
        "Freight and warehousing on the West Coast. Tom runs the fleet and most of the buying.",
    ),
    (
        "Larkfield Financial",
        "Financial services",
        "larkfield.example",
        "Lender to logistics firms. Interested in a pilot next year, no budget yet.",
    ),
]

# Name, organization, job title, email, phone, status
CONTACTS = [
    (
        "Maya Chen",
        "Brightwave Software",
        "Chief Technology Officer",
        "maya.chen@brightwave.example",
        "+1 415 555 0142",
        "customer",
    ),
    (
        "Lucas Moreau",
        "Brightwave Software",
        "Data Engineering Lead",
        "lucas.moreau@brightwave.example",
        "+1 415 555 0187",
        "qualified",
    ),
    (
        "Daniel Okafor",
        "Halden Manufacturing",
        "Operations Director",
        "d.okafor@halden-mfg.example",
        "+1 312 555 0119",
        "customer",
    ),
    (
        "Priya Raman",
        "Northpine Health",
        "IT Director",
        "priya.raman@northpinehealth.example",
        "+1 617 555 0164",
        "qualified",
    ),
    (
        "Elena Petrova",
        "Northpine Health",
        "Head of Clinical Operations",
        "elena.petrova@northpinehealth.example",
        "+1 617 555 0131",
        "customer",
    ),
    (
        "Sofia Alvarez",
        "Copperleaf Retail",
        "Head of Digital",
        "sofia@copperleaf.example",
        "+1 512 555 0108",
        "customer",
    ),
    (
        "Chloe Martin",
        "Copperleaf Retail",
        "Marketing Manager",
        "chloe.martin@copperleaf.example",
        "+1 512 555 0176",
        "qualified",
    ),
    (
        "James Whitfield",
        "Copperleaf Retail",
        "Store Operations Manager",
        "james.whitfield@copperleaf.example",
        "+1 512 555 0193",
        "lead",
    ),
    (
        "Tom Becker",
        "Ridgeway Logistics",
        "Fleet Manager",
        "tom.becker@ridgewaylogistics.example",
        "+1 206 555 0125",
        "customer",
    ),
    (
        "Marcus Reed",
        "Ridgeway Logistics",
        "Logistics Manager",
        "marcus.reed@ridgewaylogistics.example",
        "+1 206 555 0158",
        "qualified",
    ),
    (
        "Owen Brennan",
        "Ridgeway Logistics",
        "Warehouse Supervisor",
        "owen.brennan@ridgewaylogistics.example",
        None,
        "lead",
    ),
    ("Grace Liu", "Larkfield Financial", "Innovation Lead", "grace.liu@larkfield.example", "+1 646 555 0137", "lead"),
    (
        "Hannah Lindqvist",
        "Larkfield Financial",
        "Operations Analyst",
        "hannah.lindqvist@larkfield.example",
        None,
        "lead",
    ),
    ("Nadia Haddad", None, "Retail Systems Consultant", "nadia@haddadadvisory.example", "+1 503 555 0149", "lead"),
    ("Leo Fischer", None, "Freight Broker", "leo@fischerfreight.example", None, "lead"),
]

FULL_PATH = ["new", "qualified", "proposal", "negotiation"]


@dataclass
class SampleDeal:
    name: str
    organization: str
    contact: str
    path: list[str]  # every stage it has been at, the current one last
    value: int
    close_in_days: int | None = None  # open deals: days from today
    closed: tuple[int, int] | None = None  # won and lost deals: (months back, day of the month)
    last_move_days_ago: float | None = None  # open deals that have moved: when they last did
    created_days_ago: int = 0  # deals still at New
    history_gaps: list[int] = field(default_factory=lambda: [16, 12, 14, 11])

    @property
    def stage(self) -> str:
        return self.path[-1]


DEALS = [
    SampleDeal(
        "Support plan renewal", "Brightwave Software", "Maya Chen", ["new"], 12000, close_in_days=73, created_days_ago=8
    ),
    SampleDeal(
        "Loyalty app pilot", "Copperleaf Retail", "Chloe Martin", ["new"], 18500, close_in_days=54, created_days_ago=26
    ),
    SampleDeal(
        "Patient portal upgrade",
        "Northpine Health",
        "Priya Raman",
        FULL_PATH[:2],
        42000,
        close_in_days=47,
        last_move_days_ago=20,
    ),
    SampleDeal(
        "Fleet tracking rollout",
        "Ridgeway Logistics",
        "Marcus Reed",
        FULL_PATH[:2],
        27000,
        close_in_days=-15,
        last_move_days_ago=35,
    ),
    SampleDeal(
        "Plant floor dashboards",
        "Halden Manufacturing",
        "Daniel Okafor",
        FULL_PATH[:3],
        64000,
        close_in_days=19,
        last_move_days_ago=16,
    ),
    SampleDeal(
        "Data migration",
        "Brightwave Software",
        "Lucas Moreau",
        FULL_PATH[:3],
        23500,
        close_in_days=-9,
        last_move_days_ago=30,
    ),
    SampleDeal(
        "Point-of-sale refresh",
        "Copperleaf Retail",
        "Sofia Alvarez",
        FULL_PATH[:3],
        38000,
        close_in_days=40,
        last_move_days_ago=5 / 24,
    ),
    SampleDeal(
        "Clinic scheduling suite",
        "Northpine Health",
        "Elena Petrova",
        FULL_PATH,
        96000,
        close_in_days=13,
        last_move_days_ago=4,
    ),
    SampleDeal(
        "Maintenance contract",
        "Halden Manufacturing",
        "Daniel Okafor",
        ["new", "proposal", "negotiation"],
        31000,
        close_in_days=-21,
        last_move_days_ago=40,
    ),
    SampleDeal("Platform upgrade", "Brightwave Software", "Maya Chen", [*FULL_PATH, "won"], 48000, closed=(0, 17)),
    SampleDeal(
        "Analytics add-on",
        "Brightwave Software",
        "Maya Chen",
        ["new", "proposal", "negotiation", "won"],
        15000,
        closed=(0, 5),
    ),
    SampleDeal("Route planning", "Ridgeway Logistics", "Tom Becker", [*FULL_PATH, "won"], 26000, closed=(1, 24)),
    SampleDeal(
        "Line sensors, phase 1", "Halden Manufacturing", "Daniel Okafor", [*FULL_PATH, "won"], 87000, closed=(1, 3)
    ),
    SampleDeal("Telehealth licenses", "Northpine Health", "Elena Petrova", [*FULL_PATH, "won"], 41000, closed=(2, 12)),
    SampleDeal(
        "E-commerce integration", "Copperleaf Retail", "Sofia Alvarez", [*FULL_PATH, "won"], 58000, closed=(3, 21)
    ),
    SampleDeal(
        "Safety training portal", "Halden Manufacturing", "Daniel Okafor", [*FULL_PATH, "won"], 22000, closed=(4, 28)
    ),
    SampleDeal("Warehouse scanners", "Ridgeway Logistics", "Tom Becker", [*FULL_PATH, "won"], 34000, closed=(5, 18)),
    SampleDeal("Cold-chain sensors", "Ridgeway Logistics", "Tom Becker", [*FULL_PATH, "lost"], 73000, closed=(0, 11)),
    SampleDeal(
        "Billing automation", "Northpine Health", "Priya Raman", [*FULL_PATH[:3], "lost"], 52000, closed=(2, 30)
    ),
    SampleDeal(
        "In-store kiosks", "Copperleaf Retail", "James Whitfield", [*FULL_PATH[:2], "lost"], 45000, closed=(3, 6)
    ),
]

# Type, "deal" or "contact", its name, description, (days ago, "HH:MM") or (0, hours ago),
# follow-up in days from today, follow-up done
ACTIVITIES = [
    # The latest entries, as in the mockups' recent activity.
    (
        "call",
        "deal",
        "Clinic scheduling suite",
        "Walked Elena through the rollout plan. She wants weekly check-ins.",
        (0, 2),
        None,
        False,
    ),
    (
        "email",
        "deal",
        "Point-of-sale refresh",
        "Sent the proposal and pricing sheet to Sofia",
        (1, "16:20"),
        None,
        False,
    ),
    ("note", "contact", "Maya Chen", "Maya asked for weekend support in the renewal", (1, "11:05"), None, False),
    (
        "call",
        "deal",
        "Fleet tracking rollout",
        "Marcus said the fleet start date slips to January",
        (2, "15:40"),
        None,
        False,
    ),
    ("email", "contact", "Hannah Lindqvist", "Shared the warehouse case study with Hannah", (3, "09:50"), None, False),
    (
        "note",
        "deal",
        "Data migration",
        "Scope grew to three databases, so the quote needs revising",
        (5, "14:15"),
        None,
        False,
    ),
    ("call", "contact", "Grace Liu", "Intro call with Grace, interested in a pilot in Q1", (14, "10:00"), None, False),
    # Follow-ups: 3 overdue, 4 upcoming (one today), 2 later, 3 done.
    ("note", "deal", "Data migration", "Send the revised quote", (15, "10:20"), -5, False),
    ("call", "deal", "Fleet tracking rollout", "Call Marcus about the new start date", (16, "13:30"), -3, False),
    ("email", "deal", "Maintenance contract", "Chase the signed maintenance contract", (18, "09:15"), -2, False),
    ("note", "deal", "Clinic scheduling suite", "Prepare the demo for Elena's team", (15, "16:45"), 0, False),
    ("call", "deal", "Plant floor dashboards", "Confirm pricing with Daniel", (16, "11:30"), 1, False),
    ("note", "contact", "Grace Liu", "Follow up on the Q1 pilot", (20, "14:00"), 3, False),
    ("email", "contact", "Hannah Lindqvist", "Check in after the case study", (21, "10:40"), 5, False),
    ("note", "deal", "Support plan renewal", "Send the year-end renewal reminder", (25, "15:10"), 30, False),
    ("email", "deal", "Loyalty app pilot", "Share the pilot results with the store managers", (22, "12:25"), 20, False),
    ("call", "deal", "Platform upgrade", "Book the go-live date with Maya", (30, "10:00"), -20, True),
    ("email", "contact", "Tom Becker", "Send the training schedule for the route planner", (45, "09:30"), -38, True),
    ("note", "deal", "Telehealth licenses", "Confirm the purchase order number with Elena", (80, "11:00"), -74, True),
    # The rest of the story.
    (
        "note",
        "contact",
        "Nadia Haddad",
        "Met Nadia at the regional retail meetup. She advises two store chains on their systems.",
        (34, "18:10"),
        None,
        False,
    ),
    (
        "note",
        "contact",
        "Leo Fischer",
        "Leo runs a small freight brokerage and asked for a demo later in the year.",
        (47, "12:00"),
        None,
        False,
    ),
    (
        "note",
        "deal",
        "Line sensors, phase 1",
        "Phase 1 covers lines 1 to 4. Phase 2 would add the packing hall.",
        (70, "15:30"),
        None,
        False,
    ),
    (
        "call",
        "contact",
        "Owen Brennan",
        "Owen wants scanners for the new cross-dock. Too early for a proposal.",
        (28, "11:15"),
        None,
        False,
    ),
    (
        "call",
        "deal",
        "Cold-chain sensors",
        "Tom said the budget moved to fleet tracking, so cold-chain is off for this year.",
        (19, "14:30"),
        None,
        False,
    ),
    (
        "call",
        "deal",
        "Route planning",
        "Walked Tom's dispatch team through the route planner demo.",
        (40, "10:30"),
        None,
        False,
    ),
    (
        "call",
        "contact",
        "Chloe Martin",
        "Chloe wants the loyalty pilot in ten stores before scaling.",
        (26, "16:00"),
        None,
        False,
    ),
    (
        "email",
        "deal",
        "E-commerce integration",
        "Sent the integration timeline and the support contacts to Sofia.",
        (85, "09:45"),
        None,
        False,
    ),
    (
        "email",
        "contact",
        "James Whitfield",
        "Asked James whether the kiosk project might come back next year.",
        (60, "13:20"),
        None,
        False,
    ),
    ("email", "deal", "Billing automation", "Sent the revised billing proposal to Priya.", (65, "10:10"), None, False),
    (
        "email",
        "deal",
        "Patient portal upgrade",
        "Sent Priya the security questionnaire answers.",
        (23, "15:55"),
        None,
        False,
    ),
]


def closed_date(today: date, months_back: int, day: int) -> date:
    """A day in an earlier month, cut to that month's last day, and to today in the current month."""
    year, month = today.year, today.month - months_back
    while month < 1:
        year, month = year - 1, month + 12
    result = date(year, month, min(day, calendar.monthrange(year, month)[1]))
    return min(result, today)


def _on_day_at(day: date, hhmm: str, now: datetime) -> datetime:
    """That time on that day, kept at least half an hour in the past so today's entries aren't in the future."""
    hours, minutes = map(int, hhmm.split(":"))
    return min(datetime.combine(day, time(hours, minutes)), now - timedelta(minutes=30))


def _activity_time(when: tuple, now: datetime) -> datetime:
    days_ago, at = when
    if days_ago == 0:
        return now - timedelta(hours=at)
    return _on_day_at(now.date() - timedelta(days=days_ago), at, now)


def _write_organizations(conn: Connection, started: datetime) -> dict[str, int]:
    org_ids = {}
    for name, industry, website, notes in ORGANIZATIONS:
        org_ids[name] = insert_row(
            conn,
            organizations,
            name=name,
            industry=industry,
            website=website,
            notes=notes,
            created_at=started,
            updated_at=started,
        )
    return org_ids


def _write_contacts(conn: Connection, started: datetime, org_ids: dict[str, int]) -> dict[str, int]:
    contact_ids = {}
    for name, organization, job_title, email, phone, status in CONTACTS:
        contact_ids[name] = insert_row(
            conn,
            contacts,
            name=name,
            organization_id=org_ids.get(organization),
            job_title=job_title,
            email=email,
            phone=phone,
            status=status,
            created_at=started + timedelta(days=5),
            updated_at=started + timedelta(days=5),
        )
    return contact_ids


def _close_date_and_last_move(deal: SampleDeal, now: datetime) -> tuple[date, datetime | None]:
    today = now.date()
    if deal.closed is not None:
        close = closed_date(today, *deal.closed)
        return close, _on_day_at(close, "11:00", now)
    assert deal.close_in_days is not None, f"Open sample deal {deal.name!r} needs close_in_days."
    last_move = now - timedelta(days=deal.last_move_days_ago) if deal.last_move_days_ago else None
    return today + timedelta(days=deal.close_in_days), last_move


def _stage_moves(deal: SampleDeal, last_move: datetime | None) -> list[tuple[str, str, datetime]]:
    """The stage changes, latest first, spread over the weeks before the last one."""
    if last_move is None:
        return []  # it has never moved
    moves = []
    when = last_move
    for (from_stage, to_stage), gap in zip(reversed(list(zip(deal.path, deal.path[1:]))), deal.history_gaps):
        moves.append((from_stage, to_stage, when))
        when = when - timedelta(days=gap)
    return moves


def _write_deals(
    conn: Connection, now: datetime, org_ids: dict[str, int], contact_ids: dict[str, int]
) -> dict[str, int]:
    deal_ids = {}
    positions: dict[str, int] = {}
    for deal in DEALS:
        close, last_move = _close_date_and_last_move(deal, now)
        moves = _stage_moves(deal, last_move)
        created = (moves[-1][2] - timedelta(days=3)) if moves else now - timedelta(days=deal.created_days_ago)

        positions[deal.stage] = positions.get(deal.stage, 0) + 1
        values = stage_values(deal.stage, now.date(), close_date=close)
        deal_ids[deal.name] = deal_id = insert_row(
            conn,
            deals,
            name=deal.name,
            organization_id=org_ids[deal.organization],
            contact_id=contact_ids[deal.contact],
            value=deal.value,
            position=float(positions[deal.stage]),
            created_at=created,
            updated_at=last_move or created,
            **values,
        )
        for from_stage, to_stage, moved_at in moves:
            record_stage_change(conn, deal_id, from_stage, to_stage, moved_at)
    return deal_ids


def _write_activities(conn: Connection, now: datetime, contact_ids: dict[str, int], deal_ids: dict[str, int]) -> None:
    today = now.date()
    for kind, type_on, on_name, description, when, follow_up, done in ACTIVITIES:
        occurred_at = _activity_time(when, now)
        conn.execute(
            insert(activities).values(
                type=kind,
                contact_id=contact_ids[on_name] if type_on == "contact" else None,
                deal_id=deal_ids[on_name] if type_on == "deal" else None,
                description=description,
                occurred_at=occurred_at,
                follow_up_date=None if follow_up is None else today + timedelta(days=follow_up),
                follow_up_done=done,
                created_at=occurred_at,
                updated_at=occurred_at,
            )
        )


def write_sample_data(conn: Connection, now: datetime) -> None:
    now = now.replace(microsecond=0)
    started = now - timedelta(days=150)
    org_ids = _write_organizations(conn, started)
    contact_ids = _write_contacts(conn, started, org_ids)
    deal_ids = _write_deals(conn, now, org_ids, contact_ids)
    _write_activities(conn, now, contact_ids, deal_ids)


def reset(path: Path | None = None) -> None:
    """Replaces every table with the sample data, in one transaction. Works while the app runs."""
    engine = db.make_engine(path or db.db_path())
    try:
        with engine.begin() as conn:
            db.reset_tables(conn)
            write_sample_data(conn, clock.now())
    finally:
        engine.dispose()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Reset all data to the sample data.")
    parser.add_argument("--yes", action="store_true", help="reset without asking first")
    args = parser.parse_args(argv)
    if not args.yes:
        try:
            answer = input("Reset all data to the sample data? Type yes to continue. ")
        except EOFError:
            answer = ""
        if answer.strip().lower() != "yes":
            print("Nothing was changed.")
            return 0
    reset()
    print("The data has been reset to the sample data.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
