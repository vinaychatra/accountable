from datetime import date

from backend.dashboard import furthest_rank, month_starts
from backend.tests.conftest import NOW, log, new_deal


def test_the_furthest_stage_reached():
    assert furthest_rank("new", []) == 0
    assert furthest_rank("negotiation", []) == 3  # created straight into Negotiation
    assert furthest_rank("negotiation", ["new", "proposal", "proposal", "negotiation"]) == 3  # skipped Qualified
    assert furthest_rank("qualified", ["new", "proposal", "proposal", "qualified"]) == 2  # moved back
    assert furthest_rank("lost", ["proposal", "lost"]) == 2  # lost after Proposal
    assert furthest_rank("lost", []) == 0  # created straight into Lost
    assert furthest_rank("won", ["negotiation", "won"]) == 4


def test_six_months_across_a_year_end():
    assert month_starts(date(2027, 2, 14)) == [
        date(2026, 9, 1),
        date(2026, 10, 1),
        date(2026, 11, 1),
        date(2026, 12, 1),
        date(2027, 1, 1),
        date(2027, 2, 1),
    ]


def test_the_sample_dashboard(sample_client):
    dashboard = sample_client.get("/api/dashboard").json()
    assert dashboard["headline"] == {
        "revenue_this_month": 63000,
        "won_this_month": 2,
        "revenue_last_month": 113000,
        "won_last_month": 2,
        "open_value": 352000,
        "open_count": 9,
        "open_expected": 178300,
    }
    months = dashboard["months"]
    assert [m["month"] for m in months] == ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
    assert [m["revenue"] for m in months] == [34000, 22000, 58000, 41000, 113000, 63000]
    assert [m["won"] for m in months] == [1, 1, 1, 1, 2, 2]
    assert [m["lost"] for m in months] == [0, 0, 1, 1, 0, 1]
    assert [(f["stage"], f["value"], f["count"], f["share"]) for f in dashboard["funnel"]] == [
        ("new", 853000, 20, None),
        ("qualified", 822500, 18, 96),
        ("proposal", 708500, 15, 86),
        ("negotiation", 531000, 11, 75),
        ("won", 331000, 8, 62),
    ]


def test_the_sample_follow_ups_and_recent_activity(sample_client):
    dashboard = sample_client.get("/api/dashboard").json()
    overdue, upcoming = dashboard["follow_ups"]["overdue"], dashboard["follow_ups"]["upcoming"]
    assert [(f["description"], f["days"]) for f in overdue] == [
        ("Send the revised quote", -5),
        ("Call Marcus about the new start date", -3),
        ("Chase the signed maintenance contract", -2),
    ]
    assert [(f["description"], f["days"]) for f in upcoming] == [
        ("Prepare the demo for Elena's team", 0),
        ("Confirm pricing with Daniel", 1),
        ("Follow up on the Q1 pilot", 3),
        ("Check in after the case study", 5),
    ]
    assert upcoming[2]["on"]["kind"] == "contact"
    recent = dashboard["recent"]
    assert len(recent) == 10
    assert [r["on"]["name"] for r in recent] == [
        "Clinic scheduling suite",
        "Point-of-sale refresh",
        "Point-of-sale refresh",
        "Maya Chen",
        "Fleet tracking rollout",
        "Hannah Lindqvist",
        "Clinic scheduling suite",
        "Data migration",
        "Platform upgrade",
        "Grace Liu",
    ]
    assert recent[1]["type"] == "stage_change"
    assert (recent[1]["from_stage"], recent[1]["to_stage"]) == ("qualified", "proposal")
    occurred = [r["occurred_at"] for r in recent]
    assert occurred == sorted(occurred, reverse=True)


def test_winning_a_deal_and_adding_a_follow_up_change_the_dashboard(sample_client):
    clinic = next(d for d in sample_client.get("/api/deals").json() if d["name"] == "Clinic scheduling suite")
    sample_client.post(f"/api/deals/{clinic['id']}/move", json={"stage": "won"})
    dashboard = sample_client.get("/api/dashboard").json()
    assert dashboard["headline"]["revenue_this_month"] == 63000 + 96000
    assert dashboard["headline"]["won_this_month"] == 3
    assert dashboard["funnel"][-1]["value"] == 331000 + 96000
    assert dashboard["recent"][0]["description"] == "Moved from Negotiation to Won"

    follow_up = log(sample_client, "Send the contract", deal_id=clinic["id"], follow_up_date="2026-11-30")
    upcoming = sample_client.get("/api/dashboard").json()["follow_ups"]["upcoming"]
    assert "Send the contract" in [f["description"] for f in upcoming]
    sample_client.put(f"/api/activities/{follow_up['id']}/done", json={"done": True})
    upcoming = sample_client.get("/api/dashboard").json()["follow_ups"]["upcoming"]
    assert "Send the contract" not in [f["description"] for f in upcoming]


def test_an_empty_database_gives_zero_figures(client):
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["headline"]["open_value"] == 0
    assert [f["share"] for f in dashboard["funnel"]] == [None, None, None, None, None]
    assert dashboard["recent"] == [] and dashboard["follow_ups"] == {"overdue": [], "upcoming": []}
    new_deal(client, stage="won", value=5000)
    assert client.get("/api/dashboard").json()["months"][-1] == {
        "month": NOW.strftime("%Y-%m"),
        "revenue": 5000,
        "won": 1,
        "lost": 0,
    }
