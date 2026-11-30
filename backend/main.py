"""The Accountable API: startup, error handlers, and each section's routes."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from backend import activities, clock, contacts, dashboard, db, deals, errors, organizations, pipeline, seed


class _HideHealthChecks(logging.Filter):
    """The browser asks /api/health every few seconds; those lines would drown the rest."""

    def filter(self, record: logging.LogRecord) -> bool:
        return "/api/health" not in record.getMessage()


logging.getLogger("uvicorn.access").addFilter(_HideHealthChecks())


def create_app(db_path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        path = db_path or db.db_path()
        is_new = not path.exists()
        engine = db.make_engine(path)
        db.create_tables(engine)
        if is_new:
            # Sample data only goes into a new database file. An emptied one stays empty.
            with engine.begin() as conn:
                seed.write_sample_data(conn, clock.now())
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    errors.install(app)

    @app.get("/api/health")
    def health() -> dict:
        return {"ok": True}

    @app.get("/api/meta")
    def meta() -> dict:
        """The stages, statuses and activity types, so the frontend has no copy of these rules."""
        return {"stages": deals.STAGES, "statuses": contacts.STATUSES, "activity_types": activities.ACTIVITY_TYPES}

    for section in (organizations, contacts, deals, pipeline, activities, dashboard):
        app.include_router(section.router)
    return app


app = create_app()
