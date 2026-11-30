from datetime import timedelta

from backend.activities import follow_up_state
from backend.tests.conftest import NOW, log, new_contact, new_deal

TODAY = NOW.date()


def day(offset: int):
    return TODAY + timedelta(days=offset)


def test_follow_up_states_at_the_edges():
    assert follow_up_state(day(-1), False, TODAY) == "overdue"
    assert follow_up_state(day(0), False, TODAY) == "upcoming"
    assert follow_up_state(day(7), False, TODAY) == "upcoming"
    assert follow_up_state(day(8), False, TODAY) == "later"
    assert follow_up_state(day(-1), True, TODAY) == "done"
    assert follow_up_state(None, False, TODAY) is None


def test_log_on_a_contact_and_on_a_deal(client):
    contact = new_contact(client)
    deal = new_deal(client)
    on_contact = log(client, contact_id=contact["id"], follow_up_date="2026-12-01")
    on_deal = log(client, "Sent the quote", deal_id=deal["id"], occurred_at="2026-11-28T09:30")
    assert on_contact["on"] == {"kind": "contact", "id": contact["id"], "name": "Jo Smith"}
    assert on_contact["occurred_at"] == NOW.isoformat()
    assert on_contact["follow_up_state"] == "upcoming"
    assert on_deal["on"] == {"kind": "deal", "id": deal["id"], "name": "Website rebuild"}
    assert on_deal["occurred_at"] == "2026-11-28T09:30:00"


def test_an_activity_is_on_exactly_one_existing_record(client):
    contact = new_contact(client)
    deal = new_deal(client)
    body = {"type": "note", "description": "Hello"}
    assert client.post("/api/activities", json=body).status_code == 422
    both = client.post("/api/activities", json={**body, "contact_id": contact["id"], "deal_id": deal["id"]})
    assert both.status_code == 422
    assert both.json()["detail"] == "Log the activity on one contact or one deal."
    missing = client.post("/api/activities", json={**body, "deal_id": 999})
    assert missing.json()["fields"] == {"deal_id": "This deal doesn't exist. It may have been deleted."}


def test_description_and_time_are_checked(client):
    contact = new_contact(client)
    body = {"type": "email", "contact_id": contact["id"]}
    assert client.post("/api/activities", json={**body, "description": " "}).json()["fields"] == {
        "description": "Enter a description."
    }
    too_long = client.post("/api/activities", json={**body, "description": "x" * 5001})
    assert too_long.json()["fields"] == {"description": "Keep the description to 5,000 characters or fewer."}
    assert client.post("/api/activities", json={**body, "description": "x" * 5000}).status_code == 201
    future = client.post("/api/activities", json={**body, "description": "Soon", "occurred_at": "2026-11-29T15:00"})
    assert future.json()["fields"] == {"occurred_at": "This can't be in the future."}


def test_marking_done_and_not_done(client):
    contact = new_contact(client)
    activity = log(client, contact_id=contact["id"], follow_up_date="2026-11-20")
    assert activity["follow_up_state"] == "overdue"
    done = client.put(f"/api/activities/{activity['id']}/done", json={"done": True}).json()
    assert done["follow_up_done"] is True and done["follow_up_state"] == "done"
    undone = client.put(f"/api/activities/{activity['id']}/done", json={"done": False}).json()
    assert undone["follow_up_state"] == "overdue"


def test_editing_keeps_the_record_it_is_on(client):
    contact = new_contact(client)
    other = new_contact(client, "Someone else")
    activity = log(client, contact_id=contact["id"])
    body = {
        "type": "note",
        "description": "Changed",
        "occurred_at": "2026-11-27T10:00",
        "follow_up_date": "2026-12-03",
        "follow_up_done": False,
        "contact_id": other["id"],
    }
    updated = client.put(f"/api/activities/{activity['id']}", json=body).json()
    assert updated["type"] == "note"
    assert updated["description"] == "Changed"
    assert updated["on"]["id"] == contact["id"]


def test_stage_changes_cant_be_logged_edited_or_deleted(client):
    deal = new_deal(client)
    assert (
        client.post(
            "/api/activities", json={"type": "stage_change", "deal_id": deal["id"], "description": "Moved"}
        ).status_code
        == 422
    )
    client.put(f"/api/deals/{deal['id']}", json={"name": deal["name"], "stage": "qualified"})
    change = client.get(f"/api/deals/{deal['id']}").json()["timeline"][0]
    body = {"type": "note", "description": "x", "occurred_at": "2026-11-27T10:00"}
    assert client.put(f"/api/activities/{change['id']}", json=body).status_code == 409
    response = client.delete(f"/api/activities/{change['id']}")
    assert response.status_code == 409
    assert response.json()["detail"] == "Stage changes can't be deleted on their own."


def test_deleting_an_activity(client):
    contact = new_contact(client)
    activity = log(client, contact_id=contact["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_a_deals_timeline_is_newest_first(client):
    deal = new_deal(client)
    older = log(client, "Older", deal_id=deal["id"], occurred_at="2026-11-20T09:00")
    newer = log(client, "Newer", deal_id=deal["id"], occurred_at="2026-11-28T09:00")
    same_time = log(client, "Same time, logged later", deal_id=deal["id"], occurred_at="2026-11-28T09:00")
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [e["id"] for e in timeline] == [same_time["id"], newer["id"], older["id"]]
