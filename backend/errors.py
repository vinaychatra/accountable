"""Errors in plain words, as the spec's "When things go wrong" and field messages ask."""

from datetime import date
from typing import Annotated, Any

from email_validator import EmailNotValidError, validate_email
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BeforeValidator
from pydantic_core import PydanticCustomError

CHECK_FIELDS = "Check the highlighted fields."

# Messages for Pydantic's own errors, such as a value that isn't a number.
# Our validators raise errors of type "accountable" whose message is used as it is.
FIELD_MESSAGES = {
    "name": "Enter a name.",
    "email": "Enter a valid email address.",
    "value": "Enter an amount from $0 to $1,000,000,000.",
    "probability": "Enter a number from 0 to 100.",
    "stage": "Choose a stage.",
    "status": "Choose a status.",
    "type": "Choose note, call or email.",
    "description": "Enter a description.",
    "occurred_at": "Enter when it happened.",
    "close_date": "Enter a valid date.",
    "follow_up_date": "Enter a valid date.",
    "done": "Choose done or not done.",
}


class FieldErrors(Exception):
    """Raised by routes for problems found after validation, such as a link to a missing record."""

    def __init__(self, fields: dict[str, str]):
        self.fields = fields


def missing_link(kind: str) -> str:
    return f"This {kind} doesn't exist. It may have been deleted."


def not_found(kind: str) -> HTTPException:
    return HTTPException(status_code=404, detail=missing_link(kind))


def _field_errors_response(fields: dict[str, str]) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": CHECK_FIELDS, "fields": fields})


def install(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        fields: dict[str, str] = {}
        for error in exc.errors():
            location = [str(part) for part in error["loc"] if part != "body"]
            field = location[0] if location else "body"
            if field in fields:
                continue
            if error["type"] == "accountable":
                fields[field] = error["msg"]
            else:
                fields[field] = FIELD_MESSAGES.get(field, "Check this field.")
        return _field_errors_response(fields)

    @app.exception_handler(FieldErrors)
    async def field_errors(_: Request, exc: FieldErrors) -> JSONResponse:
        return _field_errors_response(exc.fields)


def _fail(message: str) -> PydanticCustomError:
    # The message goes in as context for a fixed template, so it's used as it is.
    return PydanticCustomError("accountable", "{message}", {"message": message})


def _required_text(label: str, limit: int):
    def check(value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise _fail(f"Enter a {label}.")
        value = value.strip()
        if len(value) > limit:
            raise _fail(f"Keep the {label} to {limit:,} characters or fewer.")
        return value

    return check


def _optional_text(limit: int):
    def check(value: Any) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise _fail("Check this field.")
        value = value.strip()
        if not value:
            return None
        if len(value) > limit:
            raise _fail(f"Keep this to {limit:,} characters or fewer.")
        return value

    return check


def _email(value: Any) -> str | None:
    value = _optional_text(320)(value)
    if value is None:
        return None
    try:
        validate_email(value, check_deliverability=False)
    except EmailNotValidError:
        raise _fail("Enter a valid email address.") from None
    return value


def _optional_date(value: Any) -> Any:
    # An empty date field from a form arrives as "".
    return None if value == "" else value


Name = Annotated[str, BeforeValidator(_required_text("name", 200))]
Description = Annotated[str, BeforeValidator(_required_text("description", 5000))]
Email = Annotated[str | None, BeforeValidator(_email)]
OptionalDate = Annotated[date | None, BeforeValidator(_optional_date)]


def optional_text(limit: int) -> BeforeValidator:
    """For an optional text field: `Annotated[str | None, optional_text(limit)]`."""
    return BeforeValidator(_optional_text(limit))
