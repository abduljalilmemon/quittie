"""The one Supabase admin call: deleting a user's login (DELETE /me).

Supabase Auth: DELETE {SUPABASE_URL}/auth/v1/admin/users/{user_id}, a hard delete by
default (supabase/auth, internal/api/admin.go). The secret key (sb_secret_...) goes in
the apikey header, and also as Bearer like Supabase's own clients send it; Auth reads
the Bearer header. 200 means deleted; 404 with error_code "user_not_found" means it
was already gone, so a retry after a failed commit can finish.

The key is never logged and never part of an error.
"""

import http.client
import json
import urllib.error
import urllib.request
import uuid

from app.settings import settings

TIMEOUT = 5  # seconds


class SupabaseUnavailable(Exception):
    """Supabase didn't confirm the delete (not set up, unreachable, or an error)."""


class SupabaseAdmin:
    def __init__(self, url: str, secret_key: str):
        self._url, self._key = url.rstrip("/"), secret_key

    def __repr__(self) -> str:
        return "SupabaseAdmin()"  # never the key

    def delete_user(self, user_id: uuid.UUID) -> None:
        if not self._url or not self._key:
            raise SupabaseUnavailable("Supabase admin is not set up")
        request = urllib.request.Request(
            f"{self._url}/auth/v1/admin/users/{uuid.UUID(str(user_id))}",
            method="DELETE",
            data=json.dumps({"should_soft_delete": False}).encode(),
            headers={
                "apikey": self._key,
                "Authorization": f"Bearer {self._key}",
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT):
                return
        except urllib.error.HTTPError as error:
            if error.code == 404 and _error_code(error) == "user_not_found":
                return
            raise SupabaseUnavailable(f"Supabase answered {error.code}") from None
        except (OSError, ValueError, http.client.HTTPException):  # e.g. a cut-off answer
            raise SupabaseUnavailable("Supabase is not reachable") from None


def _error_code(error: urllib.error.HTTPError) -> str | None:
    try:
        body = json.loads(error.read(4096))
    except (OSError, ValueError, http.client.HTTPException):
        return None
    return body.get("error_code") if isinstance(body, dict) else None


def get_supabase_admin() -> SupabaseAdmin:
    return SupabaseAdmin(settings.supabase_url, settings.supabase_secret_key.get_secret_value())
