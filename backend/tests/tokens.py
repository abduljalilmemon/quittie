"""Supabase-like access tokens, signed locally. Shared by the API tests."""

import json
import time
import uuid

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

ISSUER = "https://test.supabase.co/auth/v1"
KEY = ec.generate_private_key(ec.SECP256R1())


def jwk_set(*keys_and_kids) -> dict:
    keys = []
    for key, kid in keys_and_kids:
        jwk = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(key.public_key()))
        keys.append({**jwk, "kid": kid, "alg": "ES256", "use": "sig"})
    return {"keys": keys}


def token(key=KEY, kid="k1", alg="ES256", **claims) -> str:
    now = int(time.time())
    payload = {
        "sub": claims.pop("sub", str(uuid.uuid4())),
        "iss": ISSUER,
        "aud": "authenticated",
        "role": "authenticated",
        "email": "sara@example.com",
        "is_anonymous": False,
        "user_metadata": {"name": "Sara"},
        "iat": now,
        "exp": now + 3600,
        **claims,
    }
    headers = {"kid": kid} if kid else {}
    return jwt.encode(payload, key, algorithm=alg, headers=headers)


def bearer(tok: str) -> dict:
    return {"Authorization": f"Bearer {tok}"}
