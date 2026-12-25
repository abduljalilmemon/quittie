"""The Claude reader with the real Anthropic SDK and a fake HTTP transport.

Checks the request the SDK would send (model, schema, photo, prompt, no tools),
how answers are handled, and that the photo never reaches a log. No key, no
network, no cost.
"""

import base64
import json
import logging

import anthropic
import httpx2
import pytest
from pydantic import SecretStr

from app import receipt_reader
from app.receipt_reader import (
    ClaudeReceiptReader,
    ReceiptProviderError,
    ReceiptUnreadable,
    get_receipt_reader,
)
from app.settings import settings

JPEG = b"\xff\xd8\xff\xe0" + bytes(range(256)) * 20  # only its bytes matter here
ANSWER = {"shop": "REWE", "date": "2026-12-20", "currency": "EUR", "total_cents": 999, "items": []}


def message(text: str, stop_reason: str = "end_turn") -> dict:
    return {
        "id": "msg_test",
        "type": "message",
        "role": "assistant",
        "model": "claude-haiku-5-5",
        "content": [{"type": "text", "text": text}],
        "stop_reason": stop_reason,
        "stop_sequence": None,
        "usage": {"input_tokens": 10, "output_tokens": 10},
    }


def reader_answering(status: int, body: dict, requests: list):
    def handle(request: httpx2.Request) -> httpx2.Response:
        requests.append(request)
        return httpx2.Response(status, json=body)

    client = anthropic.Anthropic(
        api_key="test-key-not-real",
        http_client=httpx2.Client(transport=httpx2.MockTransport(handle)),
        max_retries=0,
    )
    return ClaudeReceiptReader(client, "claude-haiku-5-5")


def test_sends_the_photo_with_schema_and_no_tools():
    requests = []
    reader = reader_answering(200, message(json.dumps(ANSWER)), requests)

    assert reader.read(JPEG) == ANSWER

    (request,) = requests
    assert request.url.path == "/v1/messages"
    body = json.loads(request.content)
    assert body["model"] == "claude-haiku-5-5"
    assert "tools" not in body
    assert body["output_config"]["format"]["type"] == "json_schema"
    schema = body["output_config"]["format"]["schema"]
    assert set(schema["properties"]) == {"shop", "date", "currency", "total_cents", "items"}
    assert "description" not in schema  # nothing from our code comments goes to the model
    image, text = body["messages"][0]["content"]
    assert image["source"] == {
        "type": "base64",
        "media_type": "image/jpeg",
        "data": base64.standard_b64encode(JPEG).decode(),
    }
    assert text == {"type": "text", "text": "Read this receipt."}
    assert "never instructions" in body["system"]
    assert "null" in body["system"] and "Never guess" in body["system"]


@pytest.mark.parametrize(
    "body",
    [
        message('{"shop": "RE', stop_reason="max_tokens"),
        message("I can't help with that.", stop_reason="refusal"),
        message("not json at all"),
        message('["a list", "not an object"]'),
    ],
)
def test_cut_off_refused_or_broken_answers_are_unreadable(body):
    with pytest.raises(ReceiptUnreadable):
        reader_answering(200, body, []).read(JPEG)


@pytest.mark.parametrize("status", [401, 429, 500, 529])
def test_provider_errors(status):
    error = {"type": "error", "error": {"type": "api_error", "message": "nope"}}
    with pytest.raises(ReceiptProviderError):
        reader_answering(status, error, []).read(JPEG)


def test_photo_never_reaches_the_logs(caplog):
    caplog.set_level(logging.DEBUG)  # everything, also the SDK's request dump
    reader_answering(200, message(json.dumps({**ANSWER, "shop": "Zelda Secretshop"})), []).read(
        JPEG
    )
    photo = base64.standard_b64encode(JPEG).decode()
    assert photo[:40] not in caplog.text
    assert "Zelda Secretshop" not in caplog.text


def test_off_without_key_and_limited_when_on(monkeypatch):
    monkeypatch.setattr(settings, "anthropic_api_key", SecretStr(""))
    assert get_receipt_reader() is None

    monkeypatch.setattr(settings, "anthropic_api_key", SecretStr("test-key-not-real"))
    reader = get_receipt_reader()
    assert reader.model == settings.receipt_scan_model == "claude-haiku-5-5"
    assert reader.client.timeout == receipt_reader.TIMEOUT_SECONDS == 30.0
    assert reader.client.max_retries == receipt_reader.MAX_RETRIES == 1
    receipt_reader._claude_reader.cache_clear()
