"""The error format from docs/api.md: {"error": {"code", "message", "fields"?}}.

Messages and logs never contain request data (no tokens, emails, names or IBANs).
"""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg.errors import QueryCanceled
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

from app.logs import redact
from app.monitoring import capture_error

logger = logging.getLogger(__name__)

CODES = {
    401: "not_authenticated",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
}


class ApiError(Exception):
    def __init__(
        self,
        status: int,
        code: str,
        message: str,
        headers: dict | None = None,
        fields: dict[str, str] | None = None,
    ):
        self.status, self.code, self.message = status, code, message
        self.headers, self.fields = headers, fields


def not_authenticated() -> ApiError:
    return ApiError(401, "not_authenticated", "Log in again.", {"WWW-Authenticate": "Bearer"})


def not_found() -> ApiError:
    """The same 404 for unknown ids and for things in a group you're not in."""
    return ApiError(404, "not_found", "Not found.")


def forbidden(message: str = "You can't do this.", code: str = "forbidden") -> ApiError:
    return ApiError(403, code, message)


def service_unavailable(message: str) -> ApiError:
    return ApiError(503, "service_unavailable", message)


def invalid(fields: dict[str, str], code: str = "validation_error") -> ApiError:
    """A 422 found after the request body was parsed (e.g. a payer who isn't a member)."""
    return ApiError(422, code, "Check the highlighted fields.", fields=fields)


def error_response(status, code, message, fields=None, headers=None) -> JSONResponse:
    error = {"code": code, "message": message}
    if fields:
        error["fields"] = fields
    return JSONResponse({"error": error}, status_code=status, headers=headers)


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def api_error(request: Request, exc: ApiError):
        return error_response(exc.status, exc.code, exc.message, exc.fields, exc.headers)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException):
        code = CODES.get(exc.status_code, "error")
        return error_response(exc.status_code, code, str(exc.detail), headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        fields: dict[str, str] = {}
        for err in exc.errors():
            path = [str(p) for p in err["loc"] if p not in ("body", "query", "path")]
            fields.setdefault(".".join(path) or "body", err["msg"])
        return error_response(422, "validation_error", "Check the highlighted fields.", fields)

    @app.exception_handler(OperationalError)
    async def database_error(request: Request, exc: OperationalError):
        if not isinstance(exc.orig, QueryCanceled):
            raise exc  # a 500 from internal_error below
        # DB_STATEMENT_TIMEOUT_MS (app/db.py). The session rolls back when it closes,
        # so the connection goes back to the pool clean.
        logger.warning("Query timed out on %s %s", request.method, redact(request.url.path))
        return error_response(
            503, "service_unavailable", "This took too long. Try again in a moment."
        )

    @app.middleware("http")
    async def internal_error(request: Request, call_next):
        # Caught here rather than in an exception handler, because Starlette re-raises
        # after those and the server would then log the full text. Log only the type:
        # an exception's text can hold request data (e.g. a database row with an email).
        try:
            return await call_next(request)
        except Exception as exc:
            logger.error(
                "Unhandled %s on %s %s",
                type(exc).__name__,
                request.method,
                redact(request.url.path),
            )
            capture_error(exc)  # Sentry, if on: type and stack trace only (app/monitoring.py)
            return error_response(500, "internal_error", "Something went wrong on our side.")
