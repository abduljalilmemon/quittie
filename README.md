<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/public/brand/quittie-logo-light.png">
    <img src="frontend/public/brand/quittie-logo-dark.png" alt="Quittie" width="360">
  </picture>
</p>

<h3 align="center">Split the bill. Stay quitt.</h3>

<p align="center">
  <a href="https://github.com/abduljalilmemon/quittie/actions/workflows/ci.yml"><img src="https://github.com/abduljalilmemon/quittie/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/FastAPI-Python%203.12-009688?logo=fastapi&logoColor=white" alt="FastAPI on Python 3.12">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL">
</p>

<p align="center">
  <a href="https://quittie.vercel.app"><b>Web app</b></a> ·
  <a href="https://quittie.onrender.com/health"><b>API status</b></a> ·
  <a href="docs/api.md"><b>API docs</b></a>
</p>

> [!NOTE]
> The API runs on a free server. It sleeps after 15 quiet minutes, and the first request after that takes about a minute to wake it up.
> The web app and the API are not connected yet, so the web app shows demo data for now.

## The pizza problem

Four friends. One pizza night. Ana pays for the pizza, Ben gets the drinks, Cem pays the taxi home, Dana buys ice cream.

A week later, nobody remembers who paid what. Ben thinks he is even. Dana is sure she paid "something". Ana quietly does maths on a napkin.

Quittie fixes this. Everyone adds what they paid, right when they pay it. Quittie keeps the score and tells each person exactly how much to pay, and to whom. Then you pay with a bank QR code or PayPal.me, and you are done.

## Why "Quittie"?

In German, *quitt sein* means "to be even": nobody owes anybody anything. That's the goal of every group in this app.

## How it works

1. 👥 **Make a group** for your flat, your trip or your pizza night.
2. 🔗 **Share the invite link.** Friends open it and join.
3. 🧾 **Add expenses.** Who paid, how much, and who shares it: equally, or exact amounts per person.
4. 📱 **Pay back with a QR code.** Scan it with your banking app (GiroCode), or use the PayPal.me link. Then mark it as paid.

Quittie never holds or moves money. It only tells you who pays whom.

## A small example

The pizza night from above, in euros:

| Who paid | For | Amount | Shared by |
| --- | --- | ---: | --- |
| Ana | Pizza | 47.90 | all four |
| Ben | Drinks | 18.00 | all four |
| Cem | Taxi home | 24.00 | Ben, Cem, Dana (Ana walked) |
| Dana | Ice cream | 10.00 | all four |

The pizza doesn't split evenly: 47.90 / 4 = 11.975. Quittie works in whole cents, so two people pay 11.98 and two pay 11.97. The extra cents go to the first members sorted by their member id ([money rules](docs/money-rules.md)).

After everything, the balances are:

| | Paid | Their share | Balance |
| --- | ---: | ---: | ---: |
| Ana | 47.90 | 18.98 | **+28.92** (gets money back) |
| Ben | 18.00 | 26.98 | **−8.98** |
| Cem | 24.00 | 26.97 | **−2.97** |
| Dana | 10.00 | 26.97 | **−16.97** |

The balances add up to exactly 0. Our tests check that for every group.

If everyone paid back each expense on its own, that would be **11 small payments**. Quittie looks at the balances instead and finds the fewest payments:

- Ben pays Ana **8.98**
- Cem pays Ana **2.97**
- Dana pays Ana **16.97**

**3 payments, and everyone is quitt.** (These numbers come from our own code: `split_equal`, `balances` and `simplify_debts` in `backend/app/`.)

## Features

The API does everything below. The web app is still catching up: the last column says what you can already do there.

| Feature | API | Web app screen |
| --- | :---: | --- |
| Sign up and log in with email | ✅ | ✅ |
| Groups: create, rename | ✅ | ✅ |
| Invite links: create, join | ✅ | ✅ |
| Expenses, split equally or by exact amounts | ✅ | Not yet (demo list only) |
| Balances per group | ✅ | ✅ |
| Fewest payments to settle a group | ✅ | Not yet (demo only) |
| PayPal.me name in your profile | ✅ | ✅ |
| Bank account for GiroCode | ✅ | Not yet |
| Pay back with GiroCode or PayPal.me | ✅ | Not yet (placeholder) |
| Settle up: mark a payment as done | ✅ | Not yet (demo, not saved) |
| Delete your account | ✅ | Not yet (demo) |
| Scan a receipt photo to fill in an expense (off without an AI key) | ✅ | Not yet |

Euro only for now. Payment reminders may come later ([plan](docs/PLAN.md)).

---

## For developers

### How the parts fit together

```mermaid
flowchart LR
    phone["Phone or laptop browser"] --> web["Web app<br/>Next.js on Vercel"]
    web -- "log in" --> auth["Supabase Auth"]
    web -. "API calls with the login token<br/>(not connected yet)" .-> api["Backend<br/>FastAPI on Render"]
    api -- "checks the token" --> auth
    api --> db[("PostgreSQL<br/>on Neon")]
    api -. "receipt photos<br/>(only with a key)" .-> claude["Claude API"]
    api -. "errors, no personal data<br/>(only with a DSN)" .-> sentry["Sentry"]
```

Everything runs on free plans. The backend and the database are in Frankfurt. Why we chose this: [docs/deployment.md](docs/deployment.md).

### Tech stack

- **Web app:** Next.js 16, React 19, TypeScript, Tailwind CSS. Works in phone browsers.
- **Backend:** FastAPI on Python 3.12, SQLAlchemy, Alembic, PostgreSQL. Packages with [uv](https://docs.astral.sh/uv/).
- **Login:** Supabase Auth. The backend checks the login tokens.
- **Money:** always whole cents, never floats ([docs/money-rules.md](docs/money-rules.md)).
- **Optional:** [Sentry](https://sentry.io) for backend errors, the [Claude API](https://platform.claude.com/docs) for receipt scanning. Both are off until their key is set.
- **CI:** GitHub Actions runs lint and tests for the backend and a lint and build for the web app on every pull request.

### Team

| Who | Area | Folder |
| --- | --- | --- |
| Shaheryar ([@ShaheryarScriptsX](https://github.com/ShaheryarScriptsX)) | Web app | [`frontend/`](frontend/) |
| Jay ([@abduljalilmemon](https://github.com/abduljalilmemon)) | Backend, money logic, payments, hosting | [`backend/`](backend/), [`docs/`](docs/), [`scripts/`](scripts/) |
| Danish ([@danishhafeez322](https://github.com/danishhafeez322)) | Mobile app (Android first, after the web beta) | `mobile/` (not started yet) |

Quittie is a student project at BTU Cottbus.

### API

Every endpoint, with examples and error codes: [docs/api.md](docs/api.md). A running backend also shows interactive docs at `/docs`.

### Run it locally

**Backend.** Needs [uv](https://docs.astral.sh/uv/) and Docker. From `backend/`:

```sh
docker compose up -d --wait                              # Postgres in Docker
uv run alembic upgrade head                              # create the tables
uv run uvicorn app.main:app --reload --host 0.0.0.0      # http://localhost:8000/health
```

**Web app.** Needs Node 20.9 or newer. From `frontend/`:

```sh
npm install
cp .env.example .env.local
npm run dev                                              # http://localhost:3000
```

**Tests** for the backend, from `backend/`: `uv run ruff check . && uv run ruff format --check . && uv run pytest`. They use their own database, `quittie_test`, and never touch your dev data.

### Settings

Both apps read their settings from environment variables. The `.env.example` files list them all. Never commit a real `.env` or `.env.local`.

**Backend** (`backend/.env`, optional locally: copy `backend/.env.example`):

| Variable | What it is | Locally |
| --- | --- | --- |
| `DATABASE_URL` | Postgres address. Must start with `postgresql+psycopg://` | Not needed: the default matches `docker-compose.yml` |
| `SUPABASE_URL` | Your Supabase project address. The backend checks login tokens with its public keys | Needed for anything that requires a login |
| `SUPABASE_SECRET_KEY` | Supabase secret key. Only `DELETE /me` uses it. A server secret: never in the web app or in git | Leave empty: everything except `DELETE /me` works |
| `WEB_APP_URL` | Web app address. Invite links point to it | `http://localhost:3000` (default) |
| `CORS_ORIGINS` | Web addresses allowed to call the API, comma-separated | `http://localhost:3000` (default) |
| `SENTRY_DSN` | Sentry project key for backend errors. Only the error type and stack trace are sent, never request data or personal data | Leave empty: Sentry is off |
| `SENTRY_ENVIRONMENT` | Tells staging and production apart in Sentry | `production` (default) |
| `ANTHROPIC_API_KEY` | Claude API key for receipt scanning. A server secret: never in the web app or in git | Leave empty: scanning answers 503 and sends nothing |
| `RECEIPT_SCANS_PER_USER_PER_DAY`, `RECEIPT_SCANS_PER_DAY` | Daily scan limits per user and for all users together (Berlin days). The second one caps the AI cost | `10` and `100` (defaults) |
| `RECEIPT_MAX_BYTES`, `RECEIPT_MAX_MEGAPIXELS`, `RECEIPT_SCAN_MODEL` | Photo size limits and the Claude model | Defaults in `backend/.env.example` |

**Web app** (`frontend/.env.local`, copy `frontend/.env.example`):

| Variable | What it is |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Backend address, locally `http://localhost:8000` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address. The same project as the backend's `SUPABASE_URL` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key. It's public by design. Never put the secret key here |

Leave both Supabase values empty and the web app runs as a demo, without login.

**On your phone** (same Wi-Fi): open your computer's network address, for example `http://192.168.1.20:3000`. Then set `NEXT_PUBLIC_API_URL` to `http://192.168.1.20:8000`, and add `http://192.168.1.20:3000` to the backend's `CORS_ORIGINS`.

More detail: [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md).

### Read next

- [docs/PLAN.md](docs/PLAN.md): goals, timeline, who owns what
- [docs/PROGRESS.md](docs/PROGRESS.md): what's done, in review and next
- [CONTRIBUTING.md](CONTRIBUTING.md): branches, pull requests, commit messages
- [docs/money-rules.md](docs/money-rules.md): how we store and split money
- [docs/girocode.md](docs/girocode.md): GiroCode, PayPal.me and privacy for bank details

## License

[MIT](LICENSE)
