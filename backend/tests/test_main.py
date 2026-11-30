def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}


def test_meta_lists_stages_statuses_and_types_in_order(client):
    meta = client.get("/api/meta").json()
    assert [stage["key"] for stage in meta["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert [stage["probability"] for stage in meta["stages"]] == [10, 25, 50, 75, 100, 0]
    assert [stage["open"] for stage in meta["stages"]] == [True, True, True, True, False, False]
    assert [status["key"] for status in meta["statuses"]] == ["lead", "qualified", "customer"]
    assert [kind["key"] for kind in meta["activity_types"]] == ["note", "call", "email"]


def test_validation_errors_come_back_in_plain_words(client):
    response = client.post("/api/organizations", json={"name": "   "})
    assert response.status_code == 422
    assert response.json() == {"detail": "Check the highlighted fields.", "fields": {"name": "Enter a name."}}

    response = client.post("/api/deals", json={"name": "x" * 201, "value": -1, "probability": 101})
    assert response.json()["fields"] == {
        "name": "Keep the name to 200 characters or fewer.",
        "value": "Enter an amount from $0 to $1,000,000,000.",
        "probability": "Enter a number from 0 to 100.",
    }


def test_a_missing_record_says_so(client):
    response = client.get("/api/deals/999")
    assert response.status_code == 404
    assert response.json() == {"detail": "This deal doesn't exist. It may have been deleted."}
    assert client.get("/api/contacts/999").json()["detail"] == "This contact doesn't exist. It may have been deleted."


def test_an_unknown_api_address_is_a_404(client):
    assert client.get("/api/nothing-here").status_code == 404
