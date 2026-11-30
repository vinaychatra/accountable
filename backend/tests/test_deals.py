from datetime import date, timedelta

import pytest

from backend.deals import (
    MIN_GAP,
    expected_cents,
    is_late,
    is_open,
    position_between,
    stage_values,
    to_dollars,
    usual_probability,
)
from backend.tests.conftest import NOW, new_contact, new_deal, new_org

TODAY = NOW.date()

# The rules ---------------------------------------------------------------------------


def test_usual_probabilities_and_open_stages():
    assert [usual_probability(s) for s in ["new", "qualified", "proposal", "negotiation", "won", "lost"]] == [
        10,
        25,
        50,
        75,
        100,
        0,
    ]
    assert [is_open(s) for s in ["new", "negotiation", "won", "lost"]] == [True, True, False, False]


# The same cases are in frontend/src/pipeline/board.test.ts.
@pytest.mark.parametrize(
    ("value", "probability", "dollars"),
    [(12345, 10, 1235), (12345, 50, 6173), (1, 50, 1), (999, 75, 749), (8000, 25, 2000), (0, 75, 0)],
)
def test_expected_revenue_rounds_half_up(value, probability, dollars):
    assert to_dollars(expected_cents(value, probability)) == dollars


def test_a_total_is_rounded_once():
    cents = sum(expected_cents(1, 50) for _ in range(3))
    assert to_dollars(cents) == 2  # not 3, which rounding each deal first would give


def test_late_deals():
    yesterday, tomorrow = TODAY - timedelta(days=1), TODAY + timedelta(days=1)
    assert is_late("proposal", yesterday, TODAY)
    assert not is_late("proposal", TODAY, TODAY)
    assert not is_late("proposal", tomorrow, TODAY)
    assert not is_late("proposal", None, TODAY)
    assert not is_late("won", yesterday, TODAY)
    assert not is_late("lost", yesterday, TODAY)


def test_stage_values():
    assert stage_values("proposal", TODAY) == {"stage": "proposal", "probability": 50, "close_date": None}
    assert stage_values("proposal", TODAY, 60)["probability"] == 60
    assert stage_values("won", TODAY, 60) == {"stage": "won", "probability": 100, "close_date": TODAY}
    assert stage_values("lost", TODAY, close_date=date(2026, 1, 2))["close_date"] == date(2026, 1, 2)


def test_positions():
    assert position_between(None, None) == 1.0
    assert position_between(None, 3.0) == 2.0
    assert position_between(3.0, None) == 4.0
    assert position_between(1.0, 2.0) == 1.5
    assert position_between(1.0, 1.0 + MIN_GAP / 2) is None


# The routes --------------------------------------------------------------------------


def test_a_new_deal_gets_its_stage_probability_and_goes_to_the_top(client):
    first = new_deal(client, "First", stage="proposal", value=10000)
    second = new_deal(client, "Second", stage="proposal")
    assert first["probability"] == 50
    assert first["expected"] == 5000
    assert second["position"] < first["position"]
    assert client.get(f"/api/deals/{first['id']}").json()["timeline"] == []


def test_a_won_deal_created_without_a_close_date_gets_today(client):
    deal = new_deal(client, stage="won", probability=40)
    assert deal["close_date"] == TODAY.isoformat()
    assert deal["probability"] == 100


def test_a_probability_edited_without_a_stage_change_is_kept(client):
    deal = new_deal(client, stage="qualified")
    updated = client.put(
        f"/api/deals/{deal['id']}", json={"name": deal["name"], "stage": "qualified", "probability": 40}
    )
    assert updated.json()["probability"] == 40
    assert client.get(f"/api/deals/{deal['id']}").json()["timeline"] == []


def test_an_update_without_a_probability_keeps_the_one_set_by_hand(client):
    deal = new_deal(client, stage="qualified", probability=40)
    updated = client.put(f"/api/deals/{deal['id']}", json={"name": "Renamed", "stage": "qualified"})
    assert updated.json()["probability"] == 40


def test_a_stage_change_through_an_update_follows_the_rules(client):
    top = new_deal(client, "Already in Negotiation", stage="negotiation")
    deal = new_deal(client, stage="proposal", value=20000)
    body = {"name": deal["name"], "value": 20000, "stage": "negotiation", "probability": 70}
    updated = client.put(f"/api/deals/{deal['id']}", json=body).json()
    assert updated["stage"] == "negotiation"
    assert updated["probability"] == 70
    assert updated["position"] < top["position"]
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [(e["type"], e["description"], e["from_stage"], e["to_stage"]) for e in timeline] == [
        ("stage_change", "Moved from Proposal to Negotiation", "proposal", "negotiation")
    ]

    won = client.put(f"/api/deals/{deal['id']}", json={**body, "stage": "won", "probability": 70}).json()
    assert won["probability"] == 100
    assert won["close_date"] == TODAY.isoformat()


def test_moving_to_won_with_a_close_date_keeps_it(client):
    deal = new_deal(client, stage="negotiation")
    body = {"name": deal["name"], "stage": "won", "close_date": "2026-11-20"}
    assert client.put(f"/api/deals/{deal['id']}", json=body).json()["close_date"] == "2026-11-20"


def test_won_back_to_open_keeps_the_close_date_and_it_cant_be_cleared_while_won(client):
    deal = new_deal(client, stage="won", close_date="2026-11-02")
    reopened = client.put(
        f"/api/deals/{deal['id']}", json={"name": deal["name"], "stage": "negotiation", "close_date": "2026-11-02"}
    ).json()
    assert reopened["close_date"] == "2026-11-02"
    assert reopened["probability"] == 75
    assert reopened["is_late"]

    won = new_deal(client, "Won deal", stage="won")
    response = client.put(f"/api/deals/{won['id']}", json={"name": "Won deal", "stage": "won", "close_date": None})
    assert response.status_code == 422
    assert response.json()["fields"] == {"close_date": "A won or lost deal needs a close date."}


def test_the_list_has_expected_revenue_late_flags_and_links(client):
    org = new_org(client)
    contact = new_contact(client, organization_id=org["id"])
    new_deal(
        client,
        "Late",
        stage="qualified",
        value=8000,
        close_date="2026-11-01",
        organization_id=org["id"],
        contact_id=contact["id"],
    )
    new_deal(client, "On time", stage="qualified", close_date="2026-12-01")
    deals = {deal["name"]: deal for deal in client.get("/api/deals").json()}
    assert deals["Late"]["is_late"] and not deals["On time"]["is_late"]
    assert deals["Late"]["expected"] == 2000
    assert deals["Late"]["organization"] == {"id": org["id"], "name": "Acme Freight"}
    assert deals["Late"]["contact"] == {"id": contact["id"], "name": "Jo Smith"}
    assert deals["On time"]["organization"] is None


def test_value_limits_and_missing_links_are_refused(client):
    assert client.post("/api/deals", json={"name": "Big", "value": 1_000_000_001}).status_code == 422
    assert client.post("/api/deals", json={"name": "Big", "value": 1_000_000_000}).status_code == 201
    response = client.post("/api/deals", json={"name": "x", "organization_id": 99, "contact_id": 98})
    assert response.json()["fields"] == {
        "organization_id": "This organization doesn't exist. It may have been deleted.",
        "contact_id": "This contact doesn't exist. It may have been deleted.",
    }


def test_deleting_a_deal_removes_its_activities_stage_changes_included(client):
    deal = new_deal(client, stage="new")
    client.put(f"/api/deals/{deal['id']}", json={"name": deal["name"], "stage": "qualified"})
    client.post("/api/activities", json={"type": "note", "deal_id": deal["id"], "description": "A note"})
    assert client.get(f"/api/deals/{deal['id']}/delete-impact").json() == {"activities": 2}
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    assert client.get("/api/dashboard").json()["recent"] == []
