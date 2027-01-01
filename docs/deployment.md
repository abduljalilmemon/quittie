# Deployment

Owner: `area:platform`. Where the web app, backend, database and login run, and why.

## Decision (24 Dec 2026): €0 hosting

| Part | Where | Plan |
| --- | --- | --- |
| Backend (FastAPI) | [Render](https://render.com), Frankfurt | Free web service |
| Database | [Neon](https://neon.com), Frankfurt (AWS `eu-central-1`), Postgres 18 | Free |
| Login | [Supabase Auth](https://supabase.com/docs/guides/auth) | Free |
| Web app (Next.js, `frontend/`) | [Vercel](https://vercel.com), Shaheryar's account | Hobby (free) |

The backend is live since 24 Dec 2026: https://quittie.onrender.com/health. The web app is live at https://quittie.vercel.app, but it doesn't call the backend yet.

**Why:** it costs nothing, needs no credit card, and keeps the backend and our data (names, IBANs) in the EU. The catches:

- The backend sleeps after **15 quiet minutes**. The next request then takes **about a minute**. Annoying at a restaurant table, but fine for a free beta.
- Neon Free keeps only a short restore history. See "Open points" below.

**Fly.io** stays a paid option (about $5–7 a month with a card): ~2-second cold starts and included backups. We look at it again in **February**, after the beta.

## Render setup (backend)

A Render **web service** from this GitHub repo, region Frankfurt:

| Setting | Value |
| --- | --- |
| Root directory | `backend` |
| Build command | `uv sync --frozen --no-dev` |
| Start command | `uv run --no-sync alembic upgrade head && uv run --no-sync uvicorn app.main:app --host 0.0.0.0 --port $PORT` |

The start command applies new migrations before the API starts, so a deploy with a migration needs no extra step. `--no-sync` keeps `uv` from installing anything at start.

**Environment variables** (set in Render, never in git):

| Name | What |
| --- | --- |
| `DATABASE_URL` | Neon's address with **pooling off** (the host without `-pooler`). It must start with `postgresql+psycopg://`, so change the start of Neon's `postgresql://` address |
| `SUPABASE_URL` | The Supabase project address. The backend checks login tokens with its public keys |
| `SUPABASE_SECRET_KEY` | Supabase secret key, only for `DELETE /me`. Empty: everything else works, `DELETE /me` answers 503 |
| `WEB_APP_URL` | The web app's address. Invite links point there |
| `CORS_ORIGINS` | The web app's address, so it may call the API from the browser |
| `PYTHON_VERSION` | A Python 3.12 version, matching `requires-python` in `backend/pyproject.toml` |
| `SENTRY_DSN` | Optional. Sentry project key; empty: Sentry is off. Only the error type and stack trace are sent, never request data or personal data |
| `SENTRY_ENVIRONMENT` | Optional, default `production`. Tells staging and production apart in Sentry |
| `ANTHROPIC_API_KEY` | Optional. Claude API key for receipt scanning; empty: `POST /receipts/scan` answers 503 and nothing is sent |
| `RECEIPT_SCANS_PER_USER_PER_DAY`, `RECEIPT_SCANS_PER_DAY` | Optional, defaults `10` and `100`. Daily scan limits per user and for all users together (Berlin days). Every scan sent to the AI costs money, so the second one caps the bill |

The other receipt settings (`RECEIPT_MAX_BYTES`, `RECEIPT_MAX_MEGAPIXELS`, `RECEIPT_SCAN_MODEL`) have defaults in `backend/.env.example` that fit the free server's 512 MB of memory: leave them unless there is a reason.

**Limits** (issue #34, [api.md](api.md#limits)). They need no setting on Render; the defaults are in `backend/.env.example`:

- `MAX_GROUP_MEMBERS` (50), `DB_STATEMENT_TIMEOUT_MS` (10000), `RATE_LIMITS` (true).
- **The query timeout needs the direct address.** It is set with a `SET` on each new connection. That works on Neon's direct address (the host without `-pooler`, which `DATABASE_URL` uses anyway); PgBouncer in transaction mode would not keep it. Migrations in the start command use their own connection without the timeout, so a long migration is not stopped.
- **The rate limits are counted in the server's memory, per process.** Keep one uvicorn process (no `--workers`), as in the start command above; a restart or a deploy sets the counters back to zero.
- **No client IP is used.** Render's docs don't say which forwarded header holds a client address that can't be faked, so logged-in requests are counted per user and the public invite preview has one limit for everyone (300 per minute). If someone used that up on purpose, join pages would show 429 for at most a minute.

The web app needs `NEXT_PUBLIC_API_URL` set to `https://quittie.onrender.com` on Vercel (Shaheryar's area, see `frontend/.env.example`).

## Open points before the beta (31 Jan)

1. **Our own email sender for Supabase.** Supabase's built-in email is for testing only and sends very few emails per hour. Sign-up and password-reset emails for 20 beta users need custom SMTP.
2. **The same Postgres version everywhere.** Locally (`backend/docker-compose.yml`) and in CI (`.github/workflows/ci.yml`) we use Postgres 17. Neon runs 18. Move local and CI to 18, so tests run on what production runs.
3. **A backup plan.** Neon Free can only restore a few hours back. Decide on a regular `pg_dump` (for example a scheduled GitHub Action, with the dump encrypted, because it contains IBANs) and try one restore before the beta.

## Comparison (checked 21 Dec 2026)

Prices and free plans change often: check again before paying for anything.

| | Render + Neon (chosen) | Fly.io | Railway |
| --- | --- | --- | --- |
| Price | €0 | About $5–7/month, needs a card | Free can't pick a region; Hobby $5/month |
| Cold start | About 1 minute after 15 idle minutes | About 2 seconds | Free sleeps; Hobby always on |
| Database | Neon Free: doesn't expire, short restore history | Managed Postgres with backups | Backups only on Pro ($20/month) |
| EU | Frankfurt | Frankfurt, Amsterdam | Not on Free |

Ruled out:

- **Render's own free Postgres** expires after 30 days, in the middle of the beta. That's why the database is on Neon.
- **Supabase's database** (Free) pauses after 7 days of low activity, for example over the exam break. We use Supabase only for login.
- **Railway Free** can't guarantee the EU region, which rules it out for IBANs.

## Sources

- Render: [Deploy for free](https://render.com/docs/free), [Regions](https://render.com/docs/regions), [Python version](https://render.com/docs/python-version)
- Neon: [Plans](https://neon.com/docs/introduction/plans), [Regions](https://neon.com/docs/introduction/regions), [Connection pooling](https://neon.com/docs/connect/connection-pooling)
- Fly.io: [Pricing](https://fly.io/pricing/), [Managed Postgres](https://fly.io/mpg/)
- Railway: [Free plan](https://docs.railway.com/pricing/free-plan), [Plans](https://docs.railway.com/pricing/plans)
- Supabase: [Pricing](https://supabase.com/pricing), [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- Vercel: [Pricing](https://vercel.com/pricing)
