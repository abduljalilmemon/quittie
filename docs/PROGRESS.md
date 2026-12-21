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

#1 to #5 were merged without a review (no area owners, no teammates on the repo). Area owners should look through them once decided.

## In review

| PR | What |
| --- | --- |
| [#6](https://github.com/abduljalilmemon/quittie/pull/6) | GiroCode (EPC QR) payload and PayPal.me link, logic only |

## Next up

- [ ] Decide area owners
- [ ] Invite teammates to the repo
- [ ] Turn on branch protection on `main` ([checklist](github-settings-checklist.md))
- [ ] Create labels, milestones and issues (`python scripts/create_github_plan.py`)
- [ ] Claude Code project skills (`quittie-context`, `quittie-pr-review`)
- [ ] `docs/deployment.md`: compare Render, Railway, Fly.io; pick one

## Blockers / decisions

- **Area owners not decided.** Blocks reviews, invites and branch protection being useful.
- **iPhone: web beta or the Apple developer account (€99/year)?** The plan says web beta first and the Apple account only once people keep using it. Decide at kickoff.
