# Progress

A short log of where we are. Update it in every PR (see [CONTRIBUTING.md](../CONTRIBUTING.md)). The plan itself is in [PLAN.md](PLAN.md).

Last updated: 21 Dec 2026

## Current week

**Week 0: Holidays** (21 Dec 2026 – 3 Jan 2027): repo foundation and kickoff prep.

## Done

| Date | PR | What |
| --- | --- | --- |
| 20 Dec 2026 | [#1](https://github.com/abduljalilmemon/quittie/pull/1) | Repo foundation: license, CI, CONTRIBUTING, PR template, money and GiroCode docs |
| 20 Dec 2026 | [#2](https://github.com/abduljalilmemon/quittie/pull/2) | Backend skeleton: FastAPI, `/health` with DB check, Alembic, Postgres in Docker |
| 20 Dec 2026 | [#3](https://github.com/abduljalilmemon/quittie/pull/3) | App skeleton: Expo SDK 58, expo-router, placeholder screen with backend status |
| 20 Dec 2026 | [#4](https://github.com/abduljalilmemon/quittie/pull/4) | Backend CORS, so the web app can reach the API |
| 20 Dec 2026 | [#5](https://github.com/abduljalilmemon/quittie/pull/5) | Root README and this progress log |
| 21 Dec 2026 | [#6](https://github.com/abduljalilmemon/quittie/pull/6) | GiroCode (EPC QR) payload and PayPal.me link, logic only |
| 21 Dec 2026 | [#36](https://github.com/abduljalilmemon/quittie/pull/36) | Next.js web frontend in `frontend/` (Shaheryar): auth pages, dashboard with demo data |

#1 to #6 and #36 were merged without a review. Since 21 Dec, `main` requires 1 approval and green CI, so this won't happen again.

## In review

| PR | What |
| --- | --- |
| [#37](https://github.com/abduljalilmemon/quittie/pull/37) | PR review skill for Claude Code, deployment comparison and recommendation |

## Next up

- [x] Branch protection on `main`: PR, 1 approval, green CI, squash only (21 Dec)
- [x] Labels, milestones and issues created from the plan (21 Dec)
- [ ] CI job for `frontend/` (lint, types, build)
- [ ] Decide the remaining area owners (`frontend/`: Shaheryar)
- [ ] Project board (To do, In progress, Done) with all issues
- [ ] Staging deploy, following [deployment.md](deployment.md)

## Blockers / decisions

- **Area owners not fully decided.** `frontend/` belongs to Shaheryar; the app and backend owners are still open.
- **Two frontends: `app/` (Expo) and `frontend/` (Next.js).** Which one is the beta? **Cost of keeping both: every screen (login, groups, expenses, settle-up with QR) is built, tested and fixed twice, by a team of three, with 6 weeks to the beta.** Next.js is web-only, so phone apps later would still need Expo (or a rewrite). Decide at kickoff, then archive the other one.
- **iPhone: web beta or the Apple developer account (€99/year)?** The plan says web beta first and the Apple account only once people keep using it. Decide at kickoff.
