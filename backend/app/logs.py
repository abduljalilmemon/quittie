"""Keep invite tokens out of the logs (docs/api.md, "Invites").

Anyone with an invite link can join the group, so the token in /invites/{token}
paths must never be written to a log, also not by uvicorn's access log.
"""

import logging
import re

INVITE_TOKEN = re.compile(r"(/invites/)[^/?#\s\"]+")


def redact(text: str) -> str:
    return INVITE_TOKEN.sub(r"\1***", text)


class RedactInviteTokens(logging.Filter):
    """Rewrites the arguments of a log record (uvicorn passes the path as one)."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = redact(record.msg)
        if isinstance(record.args, tuple):
            record.args = tuple(redact(a) if isinstance(a, str) else a for a in record.args)
        return True


def install_log_redaction() -> None:
    """Called when the app is imported. Uvicorn's logging setup keeps logger filters."""
    access = logging.getLogger("uvicorn.access")
    if not any(isinstance(f, RedactInviteTokens) for f in access.filters):
        access.addFilter(RedactInviteTokens())
