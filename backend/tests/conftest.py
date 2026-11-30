"""Shared fixtures: a temporary database per test, a fixed clock, and helpers that
create records through the API."""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from backend import clock, db
from backend.main import create_app

NOW = datetime(2026, 11, 29, 14, 0)


@pytest.fixture(autouse=True)
def fixed_now():
    clock.set_now(NOW)
    yield
    clock.set_now(None)


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "accountable-test.db"
    assert path.resolve() != db.DEFAULT_DB_PATH, "tests must never use the user's database"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


@pytest.fixture
def client(db_file):
    """The app with an empty database. The file exists before it starts, so no sample data."""
    engine = db.make_engine(db_file)
    db.create_tables(engine)
    engine.dispose()
    with TestClient(create_app(db_file)) as test_client:
        yield test_client


@pytest.fixture
def sample_client(db_file):
    """The app started on a new database file, so it has the sample data."""
    with TestClient(create_app(db_file)) as test_client:
        yield test_client


def created(response):
    assert response.status_code == 201, response.text
    return response.json()


def new_org(client, name="Acme Freight", **fields):
    return created(client.post("/api/organizations", json={"name": name, **fields}))


def new_contact(client, name="Jo Smith", **fields):
    return created(client.post("/api/contacts", json={"name": name, **fields}))


def new_deal(client, name="Website rebuild", **fields):
    return created(client.post("/api/deals", json={"name": name, **fields}))


def log(client, description="Called about the quote", **fields):
    return created(client.post("/api/activities", json={"type": "call", "description": description, **fields}))


def by_name(items, name):
    return next(item for item in items if item["name"] == name)
