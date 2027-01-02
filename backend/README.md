# backend

The Quittie API: FastAPI (Python 3.12) with PostgreSQL. Owner: `area:backend`.

Live on Render (database on Neon): https://quittie.onrender.com/health. Setup and settings: [docs/deployment.md](../docs/deployment.md).

## Run locally

Needs [uv](https://docs.astral.sh/uv/) and Docker. From `backend/`:

```sh
docker compose up -d --wait               # start Postgres 18
uv run alembic upgrade head               # apply migrations (installs Python 3.12 and deps on first run)
uv run uvicorn app.main:app --reload      # API on http://localhost:8000, try /health and /docs
```

Since the move to Postgres 18 (like Neon), the local database lives in a new Docker volume, `backend_pgdata18`, and starts empty. An older Postgres 17 database stays untouched in `backend_pgdata`. To take your dev data along, run this from `backend/` while the old container still runs (it works in PowerShell too: the file is written inside the container and copied with `docker compose cp`, never through `>` or `<`). The dump goes next to the repo, not into it: never commit it.

```sh
docker compose exec db pg_dump -U quittie -Fc -f /tmp/dev-17.dump quittie   # in the Postgres 17 container
docker compose cp db:/tmp/dev-17.dump ../../quittie-dev-17.dump
docker compose up -d --wait                                                 # now Postgres 18, empty
docker compose cp ../../quittie-dev-17.dump db:/tmp/dev-17.dump
docker compose exec db pg_restore -U quittie -d quittie --no-owner --exit-on-error /tmp/dev-17.dump
docker compose exec db rm /tmp/dev-17.dump
uv run alembic upgrade head
```

Without dev data, `docker compose up -d --wait` and `uv run alembic upgrade head` are enough.

Settings come from environment variables (see `app/settings.py`). The defaults match `docker-compose.yml`, so `.env` is optional locally. Copy `.env.example` to `.env` to change them. `SUPABASE_SECRET_KEY` is only needed for `DELETE /me`; without it everything else works. It's a server secret: set it in the hosting's secrets, never in a file in git or in the web app.

## Check before you push

```sh
uv run ruff check . && uv run ruff format --check . && uv run pytest
```

Tests need Postgres from `docker compose up -d`. They use their own database, `quittie_test` (the `DATABASE_URL` name plus `_test`, created automatically), and never touch your dev data.

## Layout

| Path | What |
| --- | --- |
| `app/main.py` | FastAPI app and `GET /health` |
| `app/settings.py` | Settings from env vars (pydantic-settings) |
| `app/db.py` | SQLAlchemy engine, session, `Base` for models |
| `app/models.py` | Database tables (users, groups, members, invites, expenses, shares, bank accounts, settlements) |
| `app/money.py` | Money limits, equal and exact splits, balances (pure functions, see docs/money-rules.md) |
| `app/debts.py` | Debt simplification: fewest transfers to settle a group (pure function) |
| `app/auth.py` | Checks Supabase access tokens against the project's public keys, creates the user |
| `app/errors.py` | The shared error format from docs/api.md |
| `app/me.py` | `GET /me` and `PATCH /me` |
| `app/groups.py` | `GET`/`POST /groups`, `GET`/`PATCH /groups/{id}`, balances from the expenses |
| `app/invites.py` | Invite links: create, preview (no login), accept |
| `app/logs.py` | Hides invite tokens in logged paths, also in uvicorn's access log |
| `app/receipts.py` | `POST /receipts/scan`: daily limits, checks every value the AI returns. Never creates an expense |
| `app/receipt_photo.py` | Checks a receipt photo (type from its bytes, pixel caps), shrinks it and strips all metadata, in memory, one at a time |
| `app/receipt_reader.py` | Reads the photo with the Claude API (structured output, no tools). Off without `ANTHROPIC_API_KEY`; tests use a fake |
| `app/monitoring.py` | Sentry error tracking, off without `SENTRY_DSN`. Sends only the error type and stack trace: no messages, request data, names, emails, IBANs or invite links |
| `app/expenses.py` | Expenses: create, list (paged), replace, delete. Shares come from `app/money.py` |
| `app/balances.py` | Group balances, suggested transfers (`app/debts.py`) and `GET /dashboard` |
| `app/bank_account.py` | `PUT`/`DELETE /me/bank-account` (IBAN checked, never logged) |
| `app/settlements.py` | Settlements: record, list (paged), delete |
| `app/payment_details.py` | GiroCode and PayPal.me link for someone you owe (`app/payments/`) |
| `app/delete_account.py` | `DELETE /me`: Supabase login first, then our personal data |
| `app/supabase_admin.py` | The one Supabase admin call (needs `SUPABASE_SECRET_KEY`) |
| `app/paging.py` | Cursors for paged lists |
| `app/schemas.py` | Response shapes several endpoints share (a person, a group reference, UTC times) |
| `app/payments/` | GiroCode payload and QR image, PayPal.me link (`area:platform`) |
| `migrations/` | Alembic migrations. New one: `uv run alembic revision --autogenerate -m "..."` |
| `scripts/make_girocode.py` | Makes a GiroCode PNG to scan with a banking app: `uv run python -m scripts.make_girocode`. Output in `girocodes/` (git-ignored, contains an IBAN: delete after use) |
| `scripts/weekly_metrics.py` | Weekly totals (users, groups, expenses, settle-ups), counts only, read-only: `uv run python -m scripts.weekly_metrics --weeks 4`. Uses `DATABASE_URL` |
| `tests/` | pytest |

## Rules

- Money is integer cents (`BIGINT` in Postgres, `int` in Python). Never `float`. See [docs/money-rules.md](../docs/money-rules.md).
- Payment helpers (GiroCode, PayPal.me) are owned by `area:platform`. See [docs/girocode.md](../docs/girocode.md).
