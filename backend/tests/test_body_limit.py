"""At most 64 KB of request body on every route but the receipt scan (issue #34)."""

import asyncio
import json

import pytest

from app.body_limit import MAX_BODY_BYTES, BodyLimit
from tests.tokens import bearer, token

SARA = token(user_metadata={"name": "Sara"})
ORIGIN = {"Origin": "http://localhost:3000"}  # the allowed web app origin (settings default)


def group_body(size: int) -> bytes:
    """A POST /groups body of exactly `size` bytes."""
    start = b'{"name": "Flat 4B", "x": "'
    end = b'"}'
    return start + b"a" * (size - len(start) - len(end)) + end


def test_a_body_over_64_kb_is_413_in_our_format_and_readable_by_the_browser(client):
    response = client.post(
        "/groups",
        content=group_body(MAX_BODY_BYTES + 1),
        headers={**bearer(SARA), **ORIGIN, "Content-Type": "application/json"},
    )
    assert response.status_code == 413
    assert response.json() == {
        "error": {"code": "payload_too_large", "message": "The request is too large."}
    }
    assert response.headers["access-control-allow-origin"] == ORIGIN["Origin"]


def test_a_body_of_exactly_64_kb_gets_through(client):
    response = client.post(
        "/groups",
        content=group_body(MAX_BODY_BYTES),
        headers={**bearer(SARA), "Content-Type": "application/json"},
    )
    assert response.status_code == 422  # reached the app: "x" is not a known field
    assert response.json()["error"]["code"] == "validation_error"


def test_a_chunked_body_without_content_length_is_counted_too(client):
    def chunks():
        for _ in range(20):
            yield b"a" * 4096  # 80 KB in all

    response = client.post(
        "/groups", content=chunks(), headers={**bearer(SARA), "Content-Type": "application/json"}
    )
    assert response.status_code == 413


def test_the_receipt_scan_keeps_its_own_limit(client):
    # 100 KB is fine there (its limit is 10 MB); without an AI key it answers 503.
    response = client.post(
        "/receipts/scan",
        content=b"\xff\xd8" + b"a" * 100_000,
        headers={**bearer(SARA), "Content-Type": "image/jpeg"},
    )
    assert response.status_code != 413


# --- the middleware on its own: what a client can send that TestClient won't ---


def run(app, messages, headers=(), path="/groups"):
    """Run an ASGI app with the given body messages; return (status, body, app_got)."""
    sent, got = [], {}
    incoming = list(messages)

    async def receive():
        return incoming.pop(0) if incoming else {"type": "http.disconnect"}

    async def send(message):
        sent.append(message)

    scope = {
        "type": "http",
        "method": "POST",
        "path": path,
        "headers": [(k.lower().encode(), v.encode()) for k, v in headers],
        "query_string": b"",
    }
    asyncio.run(BodyLimit(app)(scope, receive, send))
    status = next((m["status"] for m in sent if m["type"] == "http.response.start"), None)
    body = b"".join(m.get("body", b"") for m in sent if m["type"] == "http.response.body")
    return status, body, got


def echo_app(got):
    async def app(scope, receive, send):
        body = b""
        while True:
            message = await receive()
            body += message.get("body", b"")
            if not message.get("more_body"):
                break
        got["body"] = body
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})

    return app


def test_a_content_length_that_lies_does_not_help():
    got = {}
    messages = [
        {"type": "http.request", "body": b"a" * 40_000, "more_body": True},
        {"type": "http.request", "body": b"a" * 40_000, "more_body": False},
    ]
    status, body, _ = run(echo_app(got), messages, headers=[("Content-Length", "10")])
    assert status == 413
    assert json.loads(body)["error"]["code"] == "payload_too_large"
    assert "body" not in got  # the app never saw any of it


def test_a_declared_length_over_the_limit_is_refused_before_reading():
    got = {}
    status, _, _ = run(echo_app(got), [], headers=[("Content-Length", str(10**9))])
    assert status == 413
    assert "body" not in got


@pytest.mark.parametrize("parts", [1, 3, 17])
def test_the_app_gets_the_whole_body_unchanged(parts):
    got = {}
    data = bytes(range(256)) * 200  # 51,200 bytes
    size = -(-len(data) // parts)
    pieces = [data[i : i + size] for i in range(0, len(data), size)]
    messages = [
        {"type": "http.request", "body": p, "more_body": i < len(pieces) - 1}
        for i, p in enumerate(pieces)
    ]
    status, body, _ = run(echo_app(got), messages)
    assert (status, body, got["body"]) == (200, b"ok", data)


def test_a_client_that_leaves_midway_gets_no_answer():
    got = {}
    messages = [{"type": "http.request", "body": b"a" * 100, "more_body": True}]
    status, _, _ = run(echo_app(got), messages)  # then http.disconnect
    assert status is None
    assert "body" not in got
