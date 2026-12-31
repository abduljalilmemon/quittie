# Progress

A short log of where we are. Update it in every PR (see [CONTRIBUTING.md](../CONTRIBUTING.md)). The plan itself is in [PLAN.md](PLAN.md).

Last updated: 25 Dec 2026

## Current week

**Week 0: Holidays** (21 Dec 2026 – 3 Jan 2027): repo foundation and kickoff prep.

- **The backend is live since 24 Dec 2026** on Render with its database on Neon: https://quittie.onrender.com/health (sleeps after 15 quiet minutes, then takes about a minute to wake up).
- **The web app (https://quittie.vercel.app) and the backend are not connected yet.** The web app still shows demo data.
- **Sentry and receipt scanning are built (#62) but off** until `SENTRY_DSN` and `ANTHROPIC_API_KEY` are set on Render.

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
| 24 Dec 2026 | [#57](https://github.com/abduljalilmemon/quittie/pull/57) | Web app (Shaheryar): Supabase login, profile from `GET`/`PATCH /me`, API status |
| 24 Dec 2026 | [#58](https://github.com/abduljalilmemon/quittie/pull/58) | Web app (Shaheryar): groups from the API (create, rename, balances), invite links and the join page |
| 24 Dec 2026 | [#60](https://github.com/abduljalilmemon/quittie/pull/60) | Bank account, settlements (counted in every balance), payment details with GiroCode and PayPal.me, `DELETE /me` (#18; part of #26, #29) |
| 25 Dec 2026 | [#61](https://github.com/abduljalilmemon/quittie/pull/61) | Docs: new README, €0 hosting decision and the real Render setup in `deployment.md` |
| 25 Dec 2026 | [#65](https://github.com/abduljalilmemon/quittie/pull/65) | Mobile skeleton (Danish): Expo app in `mobile/`: Expo Router, theme from the mobile design, shared UI components, money formatting and parsing in integer cents, tests |
| 25 Dec 2026 | [#66](https://github.com/abduljalilmemon/quittie/pull/66) | Mobile app (Danish): Supabase login, sign-up, password reset and email links, profile from `GET /me`, backend client with timeout for Render's cold start |
| 25 Dec 2026 | [#64](https://github.com/abduljalilmemon/quittie/pull/64) | Web app (Shaheryar): expenses, balances and dashboard from the API |

#1 to #6 and #36 were merged without a review. Since 21 Dec, `main` requires 1 approval and green CI (`backend`, `frontend`).

## In review

| PR | What |
| --- | --- |
| [#62](https://github.com/abduljalilmemon/quittie/pull/62) | Sentry without personal data, a read-only weekly metrics script, and receipt scanning with the Claude API (reviewed as [#63](https://github.com/abduljalilmemon/quittie/pull/63), merged into #62). Part of #20, #31, #35 |
| [#69](https://github.com/abduljalilmemon/quittie/pull/69) | Mobile app (Danish): home with totals, suggested transfers and your groups from `GET /dashboard`, new group, group screen with everyone's balance |

## Next up

- [x] Branch protection on `main`: PR, 1 approval, green CI, squash only (21 Dec)
- [x] Labels, milestones and issues created from the plan (21 Dec)
- [x] CI job for `frontend/` (21 Dec)
- [x] Web beta frontend decided: Next.js in `frontend/` (21 Dec)
- [x] Owners decided (23 Dec)
- [x] Auth decided: Supabase Auth (23 Dec)
- [ ] Project board (To do, In progress, Done) with all issues
- [x] Backend live on Render, database on Neon (24 Dec, [deployment.md](deployment.md))
- [ ] Connect the web app to the backend: `NEXT_PUBLIC_API_URL` on Vercel, `CORS_ORIGINS` and `WEB_APP_URL` on Render
- [ ] Before the beta: our own email sender for Supabase, the same Postgres version locally, in CI and on Neon, a backup plan ([deployment.md](deployment.md#open-points-before-the-beta-31-jan))
- [ ] Ask for the bank account holder's name, not a nickname (Verification of Payee): [#40](https://github.com/abduljalilmemon/quittie/issues/40)
- [ ] After #62: set `SENTRY_DSN` and `ANTHROPIC_API_KEY` on Render
- [ ] Web app: receipt scan screen, with the privacy notice before the first scan (`docs/api.md`, "Receipt scan")
- [ ] GiroCode in a banking app with reference text and umlauts, and the web app on a real iPhone: [#21](https://github.com/abduljalilmemon/quittie/issues/21)

## Blockers / decisions

- **Decided, 30 Dec 2026: GiroCode only for SEPA IBANs, with bank-safe text** (#7, #8). IBANs from the 41 SEPA countries of EPC409-09 v8.0 (plus Gibraltar) with their exact length. In the QR code the name keeps umlauts, the reference spells them out, and accents, emoji and other scripts are converted or removed. Saved data stays as typed. An old saved account that breaks the rules gives no bank transfer, never a 500 ([girocode.md](girocode.md#which-ibans-sepa-only)).
- **Decided, 31 Dec 2026: limits for the beta** (#34). Request bodies at most 64 KB (the receipt scan keeps its 10 MB). Rate limits in memory, counted per user and never per IP: 60 writes a minute, 20 invite links and 10 bank-account saves an hour; the public invite preview has one limit for everyone (300 a minute) because Render's docs don't say which client-IP header can be trusted. At most 50 members per group (409 `group_full`). Database queries stop after 10 seconds (503), migrations don't. A test sends random bad input to every route and fails on any 500 ([api.md](api.md#limits)).
- **Decided, 24 Dec 2026: €0 hosting.** Backend on Render free (Frankfurt), database on Neon free (Frankfurt, Postgres 18), login with Supabase Auth, web app on Vercel (Shaheryar's account). Fly.io (paid, about $5–7/month) is looked at again in February. Details: [deployment.md](deployment.md).
- **Decided, 24 Dec 2026: saved bank details and PayPal.me names are visible to members of your groups** (#60). Payment details still only show when you owe someone, but any member can create such a debt, so that is not a protection. The web app must say so before saving (`docs/api.md`, `docs/girocode.md` §3).
- **Decided, 23 Dec 2026: owners.** Web frontend (`frontend/`): Shaheryar, and only he edits it. Backend, payments, platform and AI: Jay. Mobile app: Danish (Expo, Android first, `mobile/`, label `area:mobile`), separate from the web beta and not needed for 31 January.
- **Decided, 23 Dec 2026: Supabase Auth.** The web app signs in with Supabase; the backend checks the token (see `docs/api.md`, #51).
- **Decided, 21 Dec 2026: the web beta is the Next.js app in `frontend/`.** Owner: Shaheryar, and nobody else edits `frontend/`. The Expo `app/` is removed (#39), so no screen is built twice. A mobile app comes later, as a separate project; the Apple developer account (€99/year) is only needed then.
