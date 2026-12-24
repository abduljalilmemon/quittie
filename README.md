# Quittie

**Split the bill. Stay quitt.**

An expense-splitting app for groups: add shared expenses, see who owes whom, and pay back with a bank QR code (GiroCode) or PayPal.me. A student project at BTU Cottbus.

## Features (so far)

- GiroCode QR codes (SVG/PNG) and PayPal.me links (backend only, no UI yet)

## Repo layout

| Folder | What | Owner |
| --- | --- | --- |
| [`frontend/`](frontend/) | Next.js web app: the web beta, works in phone browsers | `area:frontend` (Shaheryar) |
| [`backend/`](backend/) | FastAPI + PostgreSQL API | `area:backend` |
| [`docs/`](docs/) | Plan, rules and progress | everyone |
| [`scripts/`](scripts/) | Repo tooling (creates GitHub issues from the plan) | `area:platform` |

## Run it locally

**Backend** (needs [uv](https://docs.astral.sh/uv/) and Docker), from `backend/`:

```sh
docker compose up -d --wait
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --host 0.0.0.0   # http://localhost:8000/health
```

**Frontend** (needs Node 20.9+), from `frontend/`:

```sh
npm install
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                    # http://localhost:3000
```

**Phone browser** (same Wi-Fi): open your computer's network address (e.g. `http://192.168.1.20:3000`). Set `NEXT_PUBLIC_API_URL` to `http://192.168.1.20:8000` and add `http://192.168.1.20:3000` to the backend's `CORS_ORIGINS`, not `localhost`.

More detail: [frontend/README.md](frontend/README.md), [backend/README.md](backend/README.md).

## Read next

- [docs/PLAN.md](docs/PLAN.md): goals, timeline, who owns what
- [docs/PROGRESS.md](docs/PROGRESS.md): what's done, in review and next
- [CONTRIBUTING.md](CONTRIBUTING.md): branches, PRs, commit messages
- [docs/money-rules.md](docs/money-rules.md): money is integer cents
- [docs/girocode.md](docs/girocode.md): GiroCode, PayPal.me, IBAN privacy

## License

[MIT](LICENSE)
