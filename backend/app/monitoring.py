"""Error tracking with Sentry. Off when SENTRY_DSN is not set.

Nothing personal leaves the server: no names, emails, IBANs, PayPal.me names,
tokens, request bodies, headers, query strings or invite links (CLAUDE.md, docs/girocode.md
section 3). Two layers make sure of that:

1. data_collection turns off everything the SDK would collect by itself.
2. before_send rebuilds every event from an allowlist: the exception *type* and the
   stack trace (file, function, line, source code; no variables, no full paths), the request
   method and path with invite tokens hidden, and the release and environment.
   The exception message is dropped, because it can hold data (a database error
   repeats the row it failed on, e.g. an email).

Breadcrumbs, logs, spans and performance tracing are off, so nothing reaches Sentry
around those two layers. tests/test_monitoring.py checks the bytes the SDK sends.
"""

import logging
from typing import Any

import sentry_sdk
from sentry_sdk.integrations.logging import LoggingIntegration

from app.logs import redact

logger = logging.getLogger(__name__)

OFF = {"mode": "off"}
DATA_COLLECTION = {
    "user_info": False,
    "cookies": OFF,
    "http_headers": {"request": OFF},
    "http_bodies": [],
    "url_query_params": OFF,
    "gen_ai": {"inputs": False, "outputs": False},
    "database_query_data": False,
    "stack_frame_variables": False,
}

# Top-level event fields that are copied as they are. Everything else is dropped.
_KEEP = ("event_id", "timestamp", "level", "platform", "release", "environment", "sdk")
_FRAME_KEEP = (
    "filename",  # relative, e.g. app/errors.py; not abs_path, which holds the home folder
    "module",
    "function",
    "lineno",
    "colno",
    "in_app",
    "context_line",
    "pre_context",
    "post_context",
)


def _drop(*_: Any) -> None:
    return None


def _frames(stacktrace: Any) -> dict:
    frames = stacktrace.get("frames", []) if isinstance(stacktrace, dict) else []
    return {
        "frames": [{k: f[k] for k in _FRAME_KEEP if k in f} for f in frames if isinstance(f, dict)]
    }


def _exception(value: Any) -> dict:
    """Type, module and stack trace of one exception; never its message."""
    out = {k: value[k] for k in ("type", "module") if k in value}
    if isinstance(value.get("mechanism"), dict):
        mechanism = value["mechanism"]
        out["mechanism"] = {k: mechanism[k] for k in ("type", "handled") if k in mechanism}
    if "stacktrace" in value:
        out["stacktrace"] = _frames(value["stacktrace"])
    return out


def _path_only(url: Any) -> str:
    """The URL path without scheme, host, query or fragment, invite tokens hidden."""
    text = str(url)
    if "://" in text:
        text = text.split("://", 1)[1]
        text = "/" + text.split("/", 1)[1] if "/" in text else "/"
    for sep in ("?", "#"):
        text = text.split(sep, 1)[0]
    return redact(text)


def scrub_event(event: dict, hint: dict | None = None) -> dict:
    """before_send: a new event with only the allowlisted fields."""
    clean = {k: event[k] for k in _KEEP if k in event}
    values = (event.get("exception") or {}).get("values") or []
    clean["exception"] = {"values": [_exception(v) for v in values if isinstance(v, dict)]}
    request = event.get("request")
    if isinstance(request, dict):
        clean["request"] = {k: v for k, v in (("method", request.get("method")),) if v}
        if request.get("url"):
            clean["request"]["url"] = _path_only(request["url"])
    if event.get("transaction"):
        clean["transaction"] = _path_only(event["transaction"])
    runtime = (event.get("contexts") or {}).get("runtime")
    if isinstance(runtime, dict):
        clean["contexts"] = {
            "runtime": {k: runtime[k] for k in ("name", "version") if k in runtime}
        }
    return clean


def init_sentry(dsn: str, environment: str, **options: Any) -> bool:
    """Start Sentry if a DSN is set. Returns whether it is on. Tests pass a fake transport."""
    if not dsn:
        return False
    sentry_sdk.init(
        dsn=dsn,
        environment=environment,
        data_collection=DATA_COLLECTION,
        max_request_body_size="never",
        before_send=scrub_event,
        before_breadcrumb=_drop,
        before_send_log=_drop,
        before_send_span=_drop,
        traces_sample_rate=None,  # no performance tracing: spans hold URLs and queries
        # Log lines become no Sentry logs, events or breadcrumbs; errors are sent by
        # capture_error below, with only their type.
        integrations=[LoggingIntegration(level=None, event_level=None, breadcrumb_level=None)],
        **options,
    )
    logger.info("Sentry error tracking is on")
    return True


def capture_error(exc: BaseException) -> None:
    """Send an unhandled error. Does nothing when Sentry is off."""
    sentry_sdk.capture_exception(exc)
