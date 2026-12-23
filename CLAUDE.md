# CLAUDE.md

Context for Claude Code sessions in this repo.

## Project

Quittie is an expense-splitting app ("Split the bill. Stay quitt."), a student project at BTU Cottbus. Three team members, each owning their own areas. The plan, timeline and rules are in [docs/PLAN.md](docs/PLAN.md). That file is the source of truth for scope. **Never edit `docs/PLAN.md`** unless the user explicitly asks you to.

| Area | Label | Folder |
| --- | --- | --- |
| Web frontend (Next.js). Owner: Shaheryar, GitHub `ShaheryarScriptsX`. **Only he edits it** | `area:frontend` | `frontend/` |
| Backend + money logic. Owner: Jay | `area:backend` | `backend/` |
| Payments, platform + AI (CI, deployment, GiroCode, PayPal.me, receipt scanning). Owner: Jay | `area:platform` | `.github/`, `docs/`, `scripts/`, payment and AI modules |
| Mobile app (Expo, Android first). Owner: Danish, GitHub `danishhafeez322`. Separate from the web beta, not needed for 31 Jan | none yet | not in this repo yet |

**The user of these sessions is Jay and owns `area:backend` and `area:platform`** (owners decided 23 Dec 2026). Don't write frontend or mobile app code: it belongs to teammates. You can explain, review, or give hints about it.

## Stack

- `backend/`: **FastAPI** (Python) with **PostgreSQL**.
- `frontend/`: **Next.js** (TypeScript) web app. **Team decision, 21 Dec 2026: this is the web beta** (31 Jan 2027). It must work in phone browsers (Safari on iPhone, Chrome on Android). **Never edit files in `frontend/`**: only Shaheryar does; review or give hints instead. The mobile app (Expo, Android first) is Danish's, separate from the web beta.
- CI: **GitHub Actions** (`.github/workflows/ci.yml`). The jobs `backend` and `frontend` always run, and skip their steps until there is code (`*.py` in `backend/`, or `frontend/package.json`). Keep those job names stable: they are the required checks in branch protection.

## Rules

- **Money is always integer cents. Never floats.** Postgres `BIGINT`, Python `int`, TS integer `number`, JSON fields end in `_cents`. Uneven splits: leftover cents go 1 each to the first members sorted by member id. Full rules: [docs/money-rules.md](docs/money-rules.md).
- **EUR only** for now.
- Group balances must always add up to exactly 0.
- GiroCode = EPC QR version 002, UTF-8, BIC optional. See [docs/girocode.md](docs/girocode.md).
- IBANs and PayPal names are personal data: never in logs, Sentry, fixtures or commits.
- No pushing to `main`. Branches named `<type>/<description>`, Conventional Commits, PRs under about 300 lines, 1 approval and green CI. See [CONTRIBUTING.md](CONTRIBUTING.md).
- Not in scope: holding or moving money, bank connections.

## Useful files

- [docs/PLAN.md](docs/PLAN.md): plan and weekly tasks
- [docs/github-settings-checklist.md](docs/github-settings-checklist.md): branch protection and project board
- [scripts/create_github_plan.py](scripts/create_github_plan.py): creates labels, milestones and issues from `scripts/github-plan.json` (needs `gh`, dry run by default)
