"""Custom exceptions and the centralized handlers that turn them into responses.

Every error response has the same shape:
    {"error": {"code": "<machine_code>", "message": "<human text>", "details": ...}}
"""

import logging
from collections.abc import Awaitable, Callable, Mapping
from datetime import timedelta
from typing import Any, ClassVar

from fastapi import FastAPI, Request, Response, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base class for expected, client-facing errors."""

    status_code: ClassVar[int] = status.HTTP_400_BAD_REQUEST
    code: ClassVar[str] = "bad_request"
    headers: ClassVar[dict[str, str] | None] = None

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    code = "not_found"


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    code = "conflict"


class PayloadTooLargeError(AppError):
    status_code = status.HTTP_413_CONTENT_TOO_LARGE
    code = "payload_too_large"


class UnsupportedMediaTypeError(AppError):
    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    code = "unsupported_media_type"


class UnprocessableError(AppError):
    """Well-formed input whose content cannot be used, e.g. a resume without text."""

    status_code = status.HTTP_422_UNPROCESSABLE_CONTENT
    code = "unprocessable"


class ServiceUnavailableError(AppError):
    """A dependency such as file storage failed; the request can be retried."""

    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    code = "service_unavailable"


class AuthenticationError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "not_authenticated"
    headers: ClassVar[dict[str, str] | None] = {"WWW-Authenticate": "Bearer"}


class IncorrectPasswordError(AppError):
    """The current password given to confirm an account change is wrong."""

    status_code = status.HTTP_400_BAD_REQUEST
    code = "incorrect_password"


class PermissionDeniedError(AppError):
    status_code = status.HTTP_403_FORBIDDEN
    code = "permission_denied"


class TaskNotReadyError(Exception):
    """Raised by background work whose input is still being prepared, e.g.
    scoring an application whose resume is being parsed. The worker keeps what
    the task did so far and runs it again later, without using up an attempt."""

    def __init__(self, retry_after: timedelta) -> None:
        super().__init__(f"Not ready; retry after {retry_after}")
        self.retry_after = retry_after


def _error_response(
    status_code: int,
    code: str,
    message: str,
    details: Any = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        body["details"] = details
    return JSONResponse(
        status_code=status_code,
        content=jsonable_encoder({"error": body}),
        headers=headers,
    )


async def _handle_app_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AppError)
    return _error_response(exc.status_code, exc.code, exc.message, headers=exc.headers)


def _message(error: Mapping[str, Any]) -> str:
    """Pydantic prefixes our own validators' messages with "Value error, "; users
    should see just the message."""
    if error["type"] == "value_error":
        return str(error.get("ctx", {}).get("error", error["msg"]))
    return str(error["msg"])


async def _handle_validation_error(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, RequestValidationError)
    # Drop "input" so submitted values (e.g. passwords) are never echoed back.
    details = [
        {"field": ".".join(str(part) for part in err["loc"]), "message": _message(err)}
        for err in exc.errors()
    ]
    return _error_response(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "validation_error",
        "Request validation failed",
        details=details,
    )


async def _handle_http_exception(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, StarletteHTTPException)
    return _error_response(
        exc.status_code,
        "http_error",
        str(exc.detail),
        headers=exc.headers,
    )


async def _handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
    logger.exception(
        "Unhandled error",
        extra={"path": request.url.path, "method": request.method},
    )
    return _error_response(
        status.HTTP_500_INTERNAL_SERVER_ERROR,
        "internal_error",
        "An unexpected error occurred",
    )


async def _catch_unhandled_errors(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    try:
        return await call_next(request)
    except Exception as exc:  # noqa: BLE001  (last-resort handler: must catch all)
        return await _handle_unexpected_error(request, exc)


def register_exception_handlers(app: FastAPI) -> None:
    """Install error handling. Call this *before* adding CORSMiddleware.

    Starlette answers unhandled exceptions in its outermost layer, outside CORS,
    so browsers would see a 500 as a misleading "CORS error". Catching them in
    a middleware registered before CORS keeps CORS headers on every response.
    """
    app.add_exception_handler(AppError, _handle_app_error)
    app.add_exception_handler(RequestValidationError, _handle_validation_error)
    app.add_exception_handler(StarletteHTTPException, _handle_http_exception)
    app.middleware("http")(_catch_unhandled_errors)
