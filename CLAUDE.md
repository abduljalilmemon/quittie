# CLAUDE.md

Context for Claude Code sessions in this repo.

## Project

Quittie is an expense-splitting app ("Split the bill. Stay quitt."), a student project at BTU Cottbus. Three equal team members each own one area. The plan, timeline and rules are in [docs/PLAN.md](docs/PLAN.md). That file is the source of truth for scope. **Never edit `docs/PLAN.md`** unless the user explicitly asks you to.

| Area | Label | Folder |
| --- | --- | --- |
| App / frontend | `area:app` | `app/` |
| Backend + money logic | `area:backend` | `backend/` |
| Payments, platform + AI (CI, deployment, GiroCode, PayPal.me, receipt scanning) | `area:platform` | `.github/`, `docs/`, `scripts/`, payment and AI modules |
| Next.js web frontend (owner: Shaheryar, GitHub `ShaheryarScriptsX`) | `area:app` | `frontend/` |

**The user of these sessions owns `area:platform`.** Don't write app or backend feature code: it belongs to teammates. You can explain, review, or give hints about it. Platform code that has to live in `backend/` (for example the GiroCode generator) is fine, but keep it small and in its own module.

## Stack

- `app/`: React Native with **Expo** and TypeScript. Must also run on the **web** (Expo web). The beta (31 Jan 2027) is web-first, because iPhone users use Safari. Avoid phone-only libraries without a web fallback.
- `backend/`: **FastAPI** (Python) with **PostgreSQL**.
- `frontend/`: **Next.js** web app (added in #36). Whether it or the Expo `app/` is the beta frontend is **not decided yet**; see docs/PROGRESS.md. Don't edit `frontend/`: it's Shaheryar's.
- CI: **GitHub Actions** (`.github/workflows/ci.yml`). The jobs `backend` and `app` always run, and skip their steps until there is code (`*.py` in `backend/`, or `app/package.json`). Keep those job names stable: they are the required checks in branch protection.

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
