from backend.tests.conftest import by_name, log, new_contact, new_deal, new_org


def test_create_read_update_delete(client):
    org = new_org(client)
    contact = new_contact(
        client, email="jo@acme.example", phone="+1 555 0100", job_title="Buyer", organization_id=org["id"]
    )
    assert contact["status"] == "lead"
    assert contact["organization"] == {"id": org["id"], "name": "Acme Freight"}
    body = {"name": "Jo Smith-Jones", "status": "customer", "email": "jo@acme.example"}
    updated = client.put(f"/api/contacts/{contact['id']}", json=body).json()
    assert updated["name"] == "Jo Smith-Jones"
    assert updated["status"] == "customer"
    assert updated["organization"] is None
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404


def test_fields_are_checked(client):
    response = client.post(
        "/api/contacts", json={"name": "Jo", "email": "not an email", "status": "boss", "organization_id": 5}
    )
    assert response.json()["fields"] == {"email": "Enter a valid email address.", "status": "Choose a status."}
    missing = client.post("/api/contacts", json={"name": "Jo", "organization_id": 5})
    assert missing.json()["fields"] == {"organization_id": "This organization doesn't exist. It may have been deleted."}


def test_timeline_and_last_activity_include_their_deals(client):
    contact = new_contact(client)
    deal = new_deal(client, contact_id=contact["id"])
    own = log(client, "Own call", contact_id=contact["id"], occurred_at="2026-11-20T10:00")
    on_deal = log(client, "Call on the deal", deal_id=deal["id"], occurred_at="2026-11-25T10:00")
    tie = log(client, "Same time, logged later", contact_id=contact["id"], occurred_at="2026-11-25T10:00")

    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert [e["id"] for e in detail["timeline"]] == [tie["id"], on_deal["id"], own["id"]]
    assert detail["timeline"][1]["on"] == {"kind": "deal", "id": deal["id"], "name": "Website rebuild"}
    assert [d["name"] for d in detail["deals"]] == ["Website rebuild"]
    assert by_name(client.get("/api/contacts").json(), "Jo Smith")["last_activity"] == "2026-11-25T10:00:00"


def test_the_timeline_follows_the_deals_current_main_contact(client):
    first = new_contact(client, "First")
    second = new_contact(client, "Second")
    deal = new_deal(client, contact_id=first["id"])
    log(client, deal_id=deal["id"])
    client.put(f"/api/deals/{deal['id']}", json={"name": deal["name"], "contact_id": second["id"]})
    assert client.get(f"/api/contacts/{first['id']}").json()["timeline"] == []
    assert len(client.get(f"/api/contacts/{second['id']}").json()["timeline"]) == 1


def test_deleting_removes_their_activities_and_unlinks_their_deals(client):
    contact = new_contact(client)
    deal = new_deal(client, contact_id=contact["id"])
    log(client, contact_id=contact["id"])
    log(client, "Another", contact_id=contact["id"])
    on_deal = log(client, "On the deal", deal_id=deal["id"])
    assert client.get(f"/api/contacts/{contact['id']}/delete-impact").json() == {"activities": 2, "deals": 1}
    client.delete(f"/api/contacts/{contact['id']}")
    kept = client.get(f"/api/deals/{deal['id']}").json()
    assert kept["contact"] is None
    assert [e["id"] for e in kept["timeline"]] == [on_deal["id"]]
