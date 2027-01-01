"""At most 64 KB of request body, on every route but the receipt scan (issue #34).

A plain ASGI middleware, added inside CORS (app/main.py) so the browser can read the
413. The bytes are counted as they arrive: Content-Length can be missing (chunked
uploads) or wrong. A body within the limit is kept in memory (64 KB at most) and
passed on to the app unchanged.
"""

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import error_response

MAX_BODY_BYTES = 64 * 1024
# Routes with their own limit: the receipt scan reads up to RECEIPT_MAX_BYTES itself.
OWN_LIMIT = frozenset({"/receipts/scan"})


class BodyLimit:
    def __init__(self, app: ASGIApp, limit: int = MAX_BODY_BYTES) -> None:
        self.app, self.limit = app, limit

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"] in OWN_LIMIT:
            await self.app(scope, receive, send)
            return
        declared = dict(scope["headers"]).get(b"content-length", b"")
        if declared.isdigit() and int(declared) > self.limit:
            await self.too_large(scope, receive, send)
            return

        chunks: list[bytes] = []
        size = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return  # the client left: nobody to answer
            body = message.get("body", b"")
            size += len(body)
            if size > self.limit:
                await self.too_large(scope, receive, send)
                return
            chunks.append(body)
            if not message.get("more_body", False):
                break

        whole: Message | None = {"type": "http.request", "body": b"".join(chunks)}

        async def replay() -> Message:
            nonlocal whole
            if whole is not None:
                message, whole = whole, None
                return message
            return await receive()  # later calls: wait for http.disconnect as usual

        await self.app(scope, replay, send)

    @staticmethod
    async def too_large(scope: Scope, receive: Receive, send: Send) -> None:
        response = error_response(413, "payload_too_large", "The request is too large.")
        await response(scope, receive, send)
