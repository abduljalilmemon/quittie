# Progress

A short log of where we are. Update it in every PR (see [CONTRIBUTING.md](../CONTRIBUTING.md)). The plan itself is in [PLAN.md](PLAN.md).

Last updated: 24 Dec 2026

## Current week

**Week 0: Holidays** (21 Dec 2026 – 3 Jan 2027): repo foundation and kickoff prep.

## Done

| Date | PR | What |
| --- | --- | --- |
| 20 Dec 2026 | [#1](https://github.com/abduljalilmemon/quittie/pull/1) | Repo foundation: license, CI, CONTRIBUTING, PR template, money and GiroCode docs |
| 20 Dec 2026 | [#2](https://github.com/abduljalilmemon/quittie/pull/2) | Backend skeleton: FastAPI, `/health` with DB check, Alembic, Postgres in Docker |
| 20 Dec 2026 | [#3](https://github.com/abduljalilmemon/quittie/pull/3) | App skeleton: Expo SDK 58 (removed again in #39, see Decisions) |
| 20 Dec 2026 | [#4](https://github.com/abduljalilmemon/quittie/pull/4) | Backend CORS, so the web app can reach the API |
| 20 Dec 2026 | [#5](https://github.com/abduljalilmemon/quittie/pull/5) | Root README and this progress log |
| 21 Dec 2026 | [#6](https://github.com/abduljalilmemon/quittie/pull/6) | GiroCode (EPC QR) payload and PayPal.me link, logic only |
| 21 Dec 2026 | [#36](https://github.com/abduljalilmemon/quittie/pull/36) | Next.js web frontend in `frontend/` (Shaheryar): auth pages, dashboard with demo data |
| 21 Dec 2026 | [#37](https://github.com/abduljalilmemon/quittie/pull/37) | PR review skill for Claude Code, deployment comparison (recommends Fly.io) |
| 21 Dec 2026 | [#38](https://github.com/abduljalilmemon/quittie/pull/38) | CI job for `frontend/` (lint, build) |
| 22 Dec 2026 | [#39](https://github.com/abduljalilmemon/quittie/pull/39) | Expo app removed, CORS default for Next.js, docs updated for the Next.js decision |
| 22 Dec 2026 | [#41](https://github.com/abduljalilmemon/quittie/pull/41) | GiroCode QR image (PNG/SVG) and a test script; read correctly by the Sparkasse app |
| 23 Dec 2026 | [#55](https://github.com/abduljalilmemon/quittie/pull/55) | Backend foundation: models and migrations, splits and balances, debt simplification, Supabase login, `GET`/`PATCH /me` (#12, #24; part of #18, #23, #28). Replaces #52, #53, #54 |
| 23 Dec 2026 | [#51](https://github.com/abduljalilmemon/quittie/pull/51) | Docs: API contract in `docs/api.md` (#13), owners and Supabase Auth decisions, PR size rule. Replaces #50 |
| 24 Dec 2026 | [#56](https://github.com/abduljalilmemon/quittie/pull/56) | Groups and invite links: groups with balances, invites (create, preview without login, accept). Part of #18 |
| 24 Dec 2026 | [#59](https://github.com/abduljalilmemon/quittie/pull/59) | Expenses (equal and exact splits, paged lists), group balances, suggested transfers and `GET /dashboard` (#23, #28) |

#1 to #6 and #36 were merged without a review. Since 21 Dec, `main` requires 1 approval and green CI (`backend`, `frontend`).

## In review

| PR | What |
| --- | --- |
| [#60](https://github.com/abduljalilmemon/quittie/pull/60) | Bank account, settlements (counted in every balance), payment details with GiroCode and PayPal.me, `DELETE /me` (#18; part of #26, #29) |

## Next up

- [x] Branch protection on `main`: PR, 1 approval, green CI, squash only (21 Dec)
- [x] Labels, milestones and issues created from the plan (21 Dec)
- [x] CI job for `frontend/` (21 Dec)
- [x] Web beta frontend decided: Next.js in `frontend/` (21 Dec)
- [x] Owners decided (23 Dec)
- [x] Auth decided: Supabase Auth (23 Dec)
- [ ] Project board (To do, In progress, Done) with all issues
- [ ] Staging deploy, following [deployment.md](deployment.md)
- [ ] Ask for the bank account holder's name, not a nickname (Verification of Payee): [#40](https://github.com/abduljalilmemon/quittie/issues/40)
- [ ] GiroCode in a banking app with reference text and umlauts, and the web app on a real iPhone: [#21](https://github.com/abduljalilmemon/quittie/issues/21)

## Blockers / decisions

- **Decided, 24 Dec 2026: saved bank details and PayPal.me names are visible to members of your groups** (#60). Payment details still only show when you owe someone, but any member can create such a debt, so that is not a protection. The web app says so before saving (`docs/api.md`, `docs/girocode.md` §3).
- **Decided, 23 Dec 2026: owners.** Web frontend (`frontend/`): Shaheryar, and only he edits it. Backend, payments, platform and AI: Jay. Mobile app: Danish (Expo, Android first, `mobile/`, label `area:mobile`), separate from the web beta and not needed for 31 January.
- **Decided, 23 Dec 2026: Supabase Auth.** The web app signs in with Supabase; the backend checks the token (see `docs/api.md`, #51).
- **Decided, 21 Dec 2026: the web beta is the Next.js app in `frontend/`.** Owner: Shaheryar, and nobody else edits `frontend/`. The Expo `app/` is removed (#39), so no screen is built twice. A mobile app comes later, as a separate project; the Apple developer account (€99/year) is only needed then.
