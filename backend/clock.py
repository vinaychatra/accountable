"""The backend's only source of the current time.

Times are local, with no time zone: the browser and the backend run on the same computer.
Tests fix the time with set_now() so date-based figures can be checked against fixed data.
"""

from datetime import date, datetime

_fixed_now: datetime | None = None


def now() -> datetime:
    if _fixed_now is not None:
        return _fixed_now
    return datetime.now().replace(microsecond=0)


def today() -> date:
    return now().date()


def set_now(value: datetime | None) -> None:
    """Fix the current time for tests. Pass None to go back to the computer's clock."""
    global _fixed_now
    _fixed_now = value
