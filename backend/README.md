# backend

The Quittie API: FastAPI (Python) with PostgreSQL. Owner: `area:backend`.

- Money is integer cents (`BIGINT` in Postgres, `int` in Python). Never `float`. See [docs/money-rules.md](../docs/money-rules.md).
- Payment helpers (GiroCode, PayPal.me) are owned by `area:platform`. See [docs/girocode.md](../docs/girocode.md).

## CI

CI runs here only once there is at least one `.py` file in `backend/`. It then:

- installs `requirements.txt` / `requirements-dev.txt`, or the project in `pyproject.toml` (with a `dev` extra if there is one)
- runs `ruff check backend` and `ruff format --check backend`
- runs `pytest` in `backend/`
