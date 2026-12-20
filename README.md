# Quittie

**Split the bill. Stay quitt.**

An expense-splitting app for groups: add shared expenses, see who owes whom, and pay back with a bank QR code (GiroCode) or PayPal.me. A student project at BTU Cottbus.

## Repo layout

| Folder | What | Owner |
| --- | --- | --- |
| [`app/`](app/) | Expo (React Native, TypeScript) app for web, iOS and Android | `area:app` |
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

**App** (needs Node 22.13+), from `app/`:

```sh
npm install
cp .env.example .env.local     # EXPO_PUBLIC_API_URL=http://localhost:8000
npx expo start --web           # web: http://localhost:8081
```

**Phone:** run `npx expo start` and scan the QR code with **Expo Go** (same Wi-Fi). In `.env.local`, set `EXPO_PUBLIC_API_URL` to your computer's network address (e.g. `http://192.168.1.20:8000`), not `localhost`.

> **Known issue:** on the web, the app shows "Backend: error" until [PR #4](https://github.com/abduljalilmemon/quittie/pull/4) (CORS) is merged. Phones are not affected.

More detail: [app/README.md](app/README.md), [backend/README.md](backend/README.md).

## Read next

- [docs/PLAN.md](docs/PLAN.md): goals, timeline, who owns what
- [docs/PROGRESS.md](docs/PROGRESS.md): what's done, in review and next
- [CONTRIBUTING.md](CONTRIBUTING.md): branches, PRs, commit messages
- [docs/money-rules.md](docs/money-rules.md): money is integer cents
- [docs/girocode.md](docs/girocode.md): GiroCode, PayPal.me, IBAN privacy

## License

[MIT](LICENSE)
