from datetime import date, datetime, timedelta
from itertools import pairwise

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, select

from backend import clock, db, seed
from backend.db import activities, contacts, deals, organizations
from backend.main import create_app
from backend.tests.conftest import by_name, new_org


def count(engine, table, *conditions):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table).where(*conditions)).scalar()


def test_the_counts_statuses_and_links(sample_client):
    engine = sample_client.app.state.engine
    assert count(engine, organizations) == 6
    assert count(engine, deals) == 20
    assert count(engine, activities, activities.c.type != "stage_change") == 30
    for kind in ("note", "call", "email"):
        assert count(engine, activities, activities.c.type == kind) == 10

    people = sample_client.get("/api/contacts").json()
    statuses = [person["status"] for person in people]
    assert (len(people), statuses.count("lead"), statuses.count("qualified"), statuses.count("customer")) == (
        15,
        6,
        4,
        5,
    )
    assert sorted(p["name"] for p in people if p["organization"] is None) == ["Leo Fischer", "Nadia Haddad"]

    all_deals = sample_client.get("/api/deals").json()
    won_contacts = {d["contact"]["name"] for d in all_deals if d["stage"] == "won"}
    assert {p["name"] for p in people if p["status"] == "customer"} <= won_contacts

    orgs = sample_client.get("/api/organizations").json()
    larkfield = by_name(orgs, "Larkfield Financial")
    assert larkfield["contact_count"] == 2
    assert not [d for d in all_deals if d["organization"] and d["organization"]["name"] == "Larkfield Financial"]
    assert {o["industry"] for o in orgs} == {
        "Software",
        "Manufacturing",
        "Healthcare",
        "Retail",
        "Logistics",
        "Financial services",
    }

    stages = [d["stage"] for d in all_deals]
    assert [stages.count(s) for s in ("new", "qualified", "proposal", "negotiation", "won", "lost")] == [
        2,
        2,
        3,
        2,
        8,
        3,
    ]


@pytest.mark.parametrize(
    "now",
    [
        datetime(2026, 11, 29, 14, 0),
        datetime(2027, 1, 1, 0, 5),
        datetime(2027, 2, 28, 9, 0),
        datetime(2027, 3, 31, 23, 0),
        datetime(2028, 2, 29, 12, 0),
    ],
)
def test_dates_on_any_day(tmp_path, now):
    engine = db.make_engine(tmp_path / "seed.db")
    db.create_tables(engine)
    with engine.begin() as conn:
        seed.write_sample_data(conn, now)
        rows = {row.name: row for row in conn.execute(select(deals))}
        changes = conn.execute(select(activities).where(activities.c.type == "stage_change")).all()
        others = conn.execute(select(activities).where(activities.c.type != "stage_change")).all()
        stamps = [
            *conn.execute(select(organizations.c.created_at)).scalars(),
            *conn.execute(select(contacts.c.created_at)).scalars(),
        ]
    engine.dispose()
    today = now.date()

    for sample in seed.DEALS:
        row = rows[sample.name]
        if sample.closed is not None:
            months_back = sample.closed[0]
            year, month = today.year, today.month - months_back
            while month < 1:
                year, month = year - 1, month + 12
            assert (row.close_date.year, row.close_date.month) == (year, month), sample.name
            assert row.close_date <= today

    assert all(change.occurred_at <= now for change in changes)
    assert all(other.occurred_at <= now for other in others)
    assert all(other.occurred_at >= now - timedelta(days=90) for other in others)
    assert all(row.created_at <= now for row in rows.values())
    assert all(stamp <= now for stamp in stamps)
    for row in rows.values():
        moves = sorted((c for c in changes if c.deal_id == row.id), key=lambda c: c.occurred_at)
        if row.stage in ("won", "lost"):
            assert moves[-1].occurred_at.date() <= row.close_date, row.name
        if moves:
            # In time order, each move starts where the last one ended and the last ends at the current stage.
            assert len({move.occurred_at for move in moves}) == len(moves), row.name
            assert all(earlier.to_stage == later.from_stage for earlier, later in pairwise(moves)), row.name
            assert moves[-1].to_stage == row.stage, row.name


def test_sample_data_only_goes_into_a_new_database(db_file):
    with TestClient(create_app(db_file)) as first:
        engine = first.app.state.engine
        with engine.begin() as conn:
            for table in (activities, deals, contacts, organizations):
                conn.execute(delete(table))
    with TestClient(create_app(db_file)) as second:
        assert second.get("/api/organizations").json() == []


def test_the_reset_command(sample_client, monkeypatch, capsys):
    new_org(sample_client, "Kept unless reset")

    def names():
        return [o["name"] for o in sample_client.get("/api/organizations").json()]

    monkeypatch.setattr("builtins.input", lambda prompt: "no")
    seed.main([])
    assert "Kept unless reset" in names()
    assert "Nothing was changed." in capsys.readouterr().out

    def no_keyboard(prompt):
        raise EOFError

    monkeypatch.setattr("builtins.input", no_keyboard)
    seed.main([])
    assert "Kept unless reset" in names()

    monkeypatch.setattr("builtins.input", lambda prompt: "yes")
    seed.main([])
    assert "Kept unless reset" not in names()
    assert len(names()) == 6

    new_org(sample_client, "Kept unless reset")
    seed.main(["--yes"])  # no question asked
    assert len(names()) == 6


def test_a_reset_works_while_the_app_is_running(sample_client, db_file):
    org = new_org(sample_client, "Made before the reset")
    sample_client.get("/api/dashboard")  # the app's connections have been used
    clock.set_now(datetime(2026, 12, 3, 9, 0))
    seed.reset(db_file)
    assert sample_client.get(f"/api/organizations/{org['id']}").status_code == 404  # ids start again after a reset
    assert "Made before the reset" not in [o["name"] for o in sample_client.get("/api/organizations").json()]
    assert sample_client.get("/api/dashboard").json()["headline"]["open_value"] == 352000


def test_every_sample_contact_saves_unchanged(sample_client):
    for person in sample_client.get("/api/contacts").json():
        body = {
            "name": person["name"],
            "email": person["email"],
            "phone": person["phone"],
            "job_title": person["job_title"],
            "status": person["status"],
            "organization_id": person["organization"] and person["organization"]["id"],
        }
        response = sample_client.put(f"/api/contacts/{person['id']}", json=body)
        assert response.status_code == 200, (person["name"], response.text)


def test_closed_dates_are_cut_to_the_month():
    assert seed.closed_date(date(2027, 3, 31), 1, 30) == date(2027, 2, 28)
    assert seed.closed_date(date(2027, 1, 1), 0, 17) == date(2027, 1, 1)
    assert seed.closed_date(date(2027, 1, 20), 2, 12) == date(2026, 11, 12)
