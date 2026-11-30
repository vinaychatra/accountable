from sqlalchemy import update

from backend.db import deals
from backend.tests.conftest import NOW, new_deal

TODAY = NOW.date().isoformat()


def column(pipeline, stage):
    return next(c for c in pipeline["columns"] if c["stage"] == stage)


def names(pipeline, stage):
    return [deal["name"] for deal in column(pipeline, stage)["deals"]]


def move(client, deal, stage, before=None, after=None):
    body = {"stage": stage, "before_id": before and before["id"], "after_id": after and after["id"]}
    return client.post(f"/api/deals/{deal['id']}/move", json=body)


def test_the_board_has_six_columns_with_totals(client):
    new_deal(client, "A", stage="new", value=12000)
    new_deal(client, "B", stage="new", value=18500)
    new_deal(client, "C", stage="won", value=48000)
    board = client.get("/api/pipeline").json()
    assert [c["stage"] for c in board["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert names(board, "new") == ["B", "A"]  # newest at the top
    assert {k: column(board, "new")[k] for k in ("count", "value", "expected")} == {
        "count": 2,
        "value": 30500,
        "expected": 3050,
    }
    assert board["board"] == {"count": 2, "value": 30500, "expected": 3050}
    assert column(board, "won")["deals"][0]["name"] == "C"


def test_the_sample_board(sample_client):
    board = sample_client.get("/api/pipeline").json()
    assert board["board"] == {"count": 9, "value": 352000, "expected": 178300}
    totals = {c["stage"]: (c["count"], c["value"], c["expected"]) for c in board["columns"]}
    assert totals == {
        "new": (2, 30500, 3050),
        "qualified": (2, 69000, 17250),
        "proposal": (3, 125500, 62750),
        "negotiation": (2, 127000, 95250),
        "won": (8, 331000, 331000),
        "lost": (3, 170000, 0),
    }
    assert names(board, "proposal") == ["Plant floor dashboards", "Data migration", "Point-of-sale refresh"]
    late = [d["name"] for c in board["columns"] for d in c["deals"] if d["is_late"]]
    assert sorted(late) == ["Data migration", "Fleet tracking rollout", "Maintenance contract"]


def test_a_move_to_another_stage_applies_the_rules_once(client):
    deal = new_deal(client, "Mover", stage="proposal", close_date="2026-12-20")
    board = move(client, deal, "won").json()
    moved = column(board, "won")["deals"][0]
    assert (moved["stage"], moved["probability"], moved["close_date"]) == ("won", 100, TODAY)
    timeline = client.get(f"/api/deals/{deal['id']}").json()["timeline"]
    assert [e["description"] for e in timeline] == ["Moved from Proposal to Won"]

    back = column(move(client, deal, "qualified").json(), "qualified")["deals"][0]
    assert (back["probability"], back["close_date"]) == (25, TODAY)


def test_a_move_within_a_column_only_changes_the_order(client):
    c = new_deal(client, "C", stage="new")
    b = new_deal(client, "B", stage="new")
    a = new_deal(client, "A", stage="new")
    assert names(client.get("/api/pipeline").json(), "new") == ["A", "B", "C"]
    board = move(client, a, "new", before=b, after=c).json()
    assert names(board, "new") == ["B", "A", "C"]
    board = move(client, c, "new", after=b).json()
    assert names(board, "new") == ["C", "B", "A"]
    board = move(client, c, "new", before=a).json()
    assert names(board, "new") == ["B", "A", "C"]
    assert client.get(f"/api/deals/{a['id']}").json()["timeline"] == []


def test_a_drop_in_an_empty_column(client):
    deal = new_deal(client, stage="new")
    board = move(client, deal, "negotiation").json()
    assert column(board, "negotiation")["deals"][0]["position"] == 1.0


def test_renumbering_keeps_the_order(client):
    a = new_deal(client, "A", stage="new")
    b = new_deal(client, "B", stage="new")
    mover = new_deal(client, "Mover", stage="qualified")
    # B sits above A. Squeeze cards between them until there's no room left, then once more.
    above = b
    for number in range(60):
        board = move(client, mover, "new", before=above, after=a).json()
        assert names(board, "new")[-1] == "A"
        above = client.get(f"/api/deals/{mover['id']}").json()
        mover = new_deal(client, f"Mover {number}", stage="qualified")
    order = names(client.get("/api/pipeline").json(), "new")
    assert order[0] == "B" and order[-1] == "A" and len(order) == 62
    positions = [d["position"] for d in column(client.get("/api/pipeline").json(), "new")["deals"]]
    assert positions == sorted(positions)


def test_equal_positions_sort_by_id(client):
    first = new_deal(client, "First", stage="lost")
    second = new_deal(client, "Second", stage="lost")
    with client.app.state.engine.begin() as conn:
        conn.execute(update(deals).values(position=5.0))
    lost = column(client.get("/api/pipeline").json(), "lost")["deals"]
    assert [d["id"] for d in lost] == [first["id"], second["id"]]


def test_a_stale_move_is_refused(client):
    a = new_deal(client, "A", stage="new")
    b = new_deal(client, "B", stage="qualified")
    c = new_deal(client, "C", stage="new")
    stale = move(client, a, "new", before=b)
    assert stale.status_code == 409
    assert stale.json()["detail"] == "The board changed. It has been refreshed."
    assert move(client, a, "new", before=a).status_code == 409
    assert move(client, a, "new", before=a, after=c).status_code == 409
    assert move(client, b, "new", before=a, after=c).status_code == 409  # a is below c
    assert move(client, b, "new", before=c, after=a).status_code == 200


def test_the_response_has_the_new_totals(client):
    deal = new_deal(client, stage="proposal", value=10000)
    board = move(client, deal, "negotiation").json()
    assert column(board, "proposal")["value"] == 0
    assert column(board, "negotiation")["expected"] == 7500
    assert board["board"]["expected"] == 7500
