# CLAUDE.md

Context for Claude Code sessions in this repo.

## Project

Quittie is an expense-splitting app ("Split the bill. Stay quitt."), a student project at BTU Cottbus. Three team members, each owning their own areas. The plan, timeline and rules are in [docs/PLAN.md](docs/PLAN.md). That file is the source of truth for scope. **Never edit `docs/PLAN.md`** unless the user explicitly asks you to.

| Area | Owner (GitHub) | Label | Folder |
| --- | --- | --- | --- |
| Web frontend (Next.js) | Shaheryar (`ShaheryarScriptsX`) | `area:frontend` | `frontend/` |
| Backend + money logic | Jay (`abduljalilmemon`) | `area:backend` | `backend/` |
| Payments, platform + AI (CI, deployment, GiroCode, PayPal.me, receipt scanning) | Jay (`abduljalilmemon`) | `area:platform` | `.github/`, `docs/`, `scripts/`, payment and AI modules |
| Mobile app (Expo, Android first; separate from the web beta, not needed for 31 Jan) | Danish (`danishhafeez322`) | `area:mobile` | `mobile/` |

Owners decided 23 Dec 2026. **Find out who the user is** (`gh api user --jq .login`, or ask) and only write code in the areas that person owns. For other areas: explain, review or give hints.

## Stack

- `backend/`: **FastAPI** (Python) with **PostgreSQL**.
- `frontend/`: **Next.js** (TypeScript) web app. **Team decision, 21 Dec 2026: this is the web beta** (31 Jan 2027). It must work in phone browsers (Safari on iPhone, Chrome on Android). **Only Shaheryar's sessions edit `frontend/`**; in anyone else's, review or give hints instead.
- `mobile/`: **Expo** app, Android first, separate from the web beta. **Only Danish's sessions edit `mobile/`**; in anyone else's, review or give hints instead.
- CI: **GitHub Actions** (`.github/workflows/ci.yml`). The jobs `backend` and `frontend` always run, and skip their steps until there is code (`*.py` in `backend/`, or `frontend/package.json`). Keep those job names stable: they are the required checks in branch protection.

## Rules

- **Money is always integer cents. Never floats.** Postgres `BIGINT`, Python `int`, TS integer `number`, JSON fields end in `_cents`. Uneven splits: leftover cents go 1 each to the first members sorted by member id. Full rules: [docs/money-rules.md](docs/money-rules.md).
- **EUR only** for now.
- Group balances must always add up to exactly 0.
- GiroCode = EPC QR version 002, UTF-8, BIC optional. See [docs/girocode.md](docs/girocode.md).
- IBANs and PayPal names are personal data: never in logs, Sentry, fixtures or commits.
- No pushing to `main`. Branches named `<type>/<description>`, Conventional Commits, one feature per PR (bigger is OK if the description guides the reviewer: reading order, what each part does, which files need the most care), 1 approval and green CI. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Not in scope: holding or moving money, bank connections.

## Useful files

- [docs/PLAN.md](docs/PLAN.md): plan and weekly tasks
- [docs/github-settings-checklist.md](docs/github-settings-checklist.md): branch protection and project board
- [scripts/create_github_plan.py](scripts/create_github_plan.py): creates labels, milestones and issues from `scripts/github-plan.json` (needs `gh`, dry run by default)
