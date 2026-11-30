"""The database: where it lives, the engine, and the four tables.

This is the only module that knows the database is SQLite. Moving to Postgres changes
`make_engine()` and little else.
"""

import os
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    Boolean,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    insert,
    select,
)

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = ROOT / "data" / "accountable.db"


def db_path() -> Path:
    """The database file: ACCOUNTABLE_DB if it's set, otherwise data/accountable.db."""
    value = os.environ.get("ACCOUNTABLE_DB")
    return Path(value).resolve() if value else DEFAULT_DB_PATH


metadata = MetaData()


def _timestamps() -> list[Column]:
    return [Column("created_at", DateTime, nullable=False), Column("updated_at", DateTime, nullable=False)]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(200)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(100)),
    Column("job_title", String(200)),
    Column("organization_id", Integer, ForeignKey("organizations.id"), index=True),
    Column("status", String(20), nullable=False, default="lead"),
    *_timestamps(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id"), index=True),
    Column("contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False, default=0),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Float, nullable=False),
    *_timestamps(),
    Index("ix_deals_stage_position", "stage", "position"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date, index=True),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    *_timestamps(),
)


def make_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    # autocommit=False keeps table changes inside transactions too, so a reset is all or nothing.
    # The timeout lets a write wait for another one, such as a reset while the app is running.
    return create_engine(
        f"sqlite:///{path}",
        connect_args={"check_same_thread": False, "timeout": 15, "autocommit": False},
    )


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)


def reset_tables(conn) -> None:
    """Drop and recreate every table, inside the caller's transaction."""
    metadata.drop_all(conn)
    metadata.create_all(conn)


def insert_row(conn: Connection, table: Table, **values) -> int:
    """Adds a row and returns its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


def exists(conn: Connection, table: Table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


def get_engine(request: Request) -> Engine:
    return request.app.state.engine


# Routes take `db: DB` and open a transaction with `with db.begin() as conn:`, which commits
# before the response goes back, so the next request always sees the change.
DB = Annotated[Engine, Depends(get_engine)]
