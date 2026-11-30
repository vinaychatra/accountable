from backend.tests.conftest import by_name, new_contact, new_deal, new_org


def test_create_read_update_delete(client):
    org = new_org(client, website="acme.example", industry="Logistics", notes="Two depots")
    assert org == {
        "id": org["id"],
        "name": "Acme Freight",
        "website": "acme.example",
        "industry": "Logistics",
        "notes": "Two depots",
    }
    body = {"name": "Acme Freight Ltd", "website": "https://www.acme.example/"}
    updated = client.put(f"/api/organizations/{org['id']}", json=body).json()
    assert updated["name"] == "Acme Freight Ltd"
    assert updated["website"] == "https://www.acme.example/"
    assert updated["industry"] is None
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_the_name_is_required_and_at_most_200_characters(client):
    assert client.post("/api/organizations", json={}).json()["fields"] == {"name": "Enter a name."}
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201
    assert client.post("/api/organizations", json={"name": "x" * 201}).status_code == 422


def test_the_list_counts_contacts_open_deals_and_open_value(client):
    org = new_org(client)
    new_org(client, "Empty Co")
    new_contact(client, organization_id=org["id"])
    new_contact(client, "Sam", organization_id=org["id"])
    new_deal(client, "Open one", organization_id=org["id"], stage="proposal", value=10000)
    new_deal(client, "Open two", organization_id=org["id"], stage="new", value=2500)
    new_deal(client, "Won one", organization_id=org["id"], stage="won", value=99000)
    listed = client.get("/api/organizations").json()
    assert [o["name"] for o in listed] == ["Acme Freight", "Empty Co"]
    acme = by_name(listed, "Acme Freight")
    assert (acme["contact_count"], acme["open_deal_count"], acme["open_value"]) == (2, 2, 12500)
    empty = by_name(listed, "Empty Co")
    assert (empty["contact_count"], empty["open_deal_count"], empty["open_value"]) == (0, 0, 0)


def test_one_organization_with_its_contacts_and_deals(client):
    org = new_org(client)
    new_contact(client, organization_id=org["id"])
    new_deal(client, organization_id=org["id"])
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in detail["contacts"]] == ["Jo Smith"]
    assert [d["name"] for d in detail["deals"]] == ["Website rebuild"]


def test_deleting_keeps_its_contacts_and_deals_with_no_organization(client):
    org = new_org(client)
    contact = new_contact(client, organization_id=org["id"])
    deal = new_deal(client, organization_id=org["id"])
    new_deal(client, "Second deal", organization_id=org["id"])
    assert client.get(f"/api/organizations/{org['id']}/delete-impact").json() == {"contacts": 1, "deals": 2}
    client.delete(f"/api/organizations/{org['id']}")
    assert client.get(f"/api/contacts/{contact['id']}").json()["organization"] is None
    assert client.get(f"/api/deals/{deal['id']}").json()["organization"] is None
