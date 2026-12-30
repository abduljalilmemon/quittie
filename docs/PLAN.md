# Quittie plan

> Split the bill. Stay quitt.

This is the plan all three of us follow. If it's not here or on the project board, it's not part of this sprint.
Full reasoning: [Quittie project plan v2](https://claude.ai/artifact/AGvjLp896j4oWXxj6F6jgk).

## Goal

- **31 Jan 2027:** private beta for 20 friends (web version, works on iPhone and Android browsers).
- **14 Feb 2027:** beta ends. Feature freeze, exam break.
- **April 2027:** public launch to BTU student associations.

### How we know it worked

| Milestone | Target |
| --- | --- |
| Beta (31 Jan) | 20 users, 5 groups with at least one expense each |
| End of beta (14 Feb) | 100 expenses, 10 settle-ups, zero money bugs (every group's balances sum to 0) |
| Launch (April) | 100 users, 30% add an expense in their second week |

## Who owns what

| Area | Owner | Label |
| --- | --- | --- |
| Web frontend (Next.js, `frontend/`) | Shaheryar (only he edits it) | `area:frontend` |
| Backend + money logic | Jay | `area:backend` |
| Payments, platform + AI | Jay | `area:platform` |
| Mobile app (Expo, `mobile/`, Android first; separate from the web beta, not needed for 31 Jan) | Danish | `area:mobile` |

Each owner writes their own code, tests and a short write-up in `docs/`. Help with hints, never by taking over someone's feature.

## Decide at kickoff (before week 1 work starts)

- [x] Confirm owners for each area (decided 23 Dec 2026): web frontend Shaheryar; backend, payments, platform and AI Jay; mobile app Danish
- [x] Web version for the beta: **Next.js in `frontend/`** (decided 21 Dec 2026; the Expo app was dropped). A mobile app comes later, separately; Apple developer account ($99/year) only then
- [x] Auth: **Supabase Auth** (decided 23 Dec 2026)
- [x] Hosting: **€0** (decided 24 Dec 2026): backend on Render, database on Neon (both Frankfurt), web app on Vercel. Fly.io (paid) is looked at again in February. See [deployment.md](deployment.md)
- [x] Money rules: integer cents; leftover cents of an uneven split go to members in a fixed order (by member id)
- [x] API contract: list main endpoints in `docs/api.md`
- [ ] Check the BTU exam calendar; move dates if exams start before 15 Feb

## Week by week

Every task below is a GitHub issue in the matching milestone. Tick it here when the issue closes.

### Week 0: Holidays (21 Dec – 3 Jan)

- [x] **Platform:** repo foundation PR (license, PR template, CONTRIBUTING, CI, folder layout)
- [ ] **Platform:** kickoff call agenda
- [ ] **Frontend / Backend:** optional tutorials (Next.js, FastAPI)

### Week 1: Setup (4 – 10 Jan)

- [ ] **Frontend:** Next.js app works in phone browsers, navigation, login screen
- [x] **Backend:** FastAPI skeleton, Postgres, first data model and migration
- [x] **Backend:** API contract in `docs/api.md`
- [ ] **Platform:** branch protection on `main`, project board
- [x] **Platform:** money rules in `docs/money-rules.md`
- [x] **Platform:** CI runs lint and tests for both `frontend/` and `backend/`

### Week 2: Groups (11 – 17 Jan)

- [ ] **Frontend:** create group, invite link, group list
- [x] **Backend:** users, groups, invites API + tests
- [ ] **Platform:** staging deploy (backend + web app), Sentry error tracking (backend live on Render since 24 Dec; web app not connected yet)
- [ ] **Platform:** GiroCode prototype; test the web app on a real iPhone

### Week 3: Expenses (18 – 24 Jan)

- [ ] **Frontend:** add expense screen, expense list
- [x] **Backend:** expenses API, equal and exact splits, balances
- [x] **Backend:** CI test: every group's balances sum to 0
- [ ] **Platform:** GiroCode + PayPal.me generator with tests
- [ ] **Platform:** privacy policy page, delete-account endpoint

### Week 4: Settle up + beta (25 – 31 Jan)

- [ ] **Frontend:** balances screen, settle-up screen with QR
- [x] **Backend:** debt simplification + tests
- [ ] **Platform:** settle-up API, production deploy
- [ ] **Everyone:** beta to 20 friends on 31 Jan

### Week 5: Feedback (1 – 7 Feb)

- [ ] **Everyone:** fix bugs beta users report in your area
- [ ] **Platform:** weekly metrics (users, groups, expenses, settle-ups)
- [ ] **Platform:** collect 20 real receipts for testing

### Week 6: Freeze (8 – 14 Feb)

- [ ] **Frontend:** empty and loading states, polish
- [ ] **Backend:** API hardening (validation, error messages)
- [ ] **Platform:** receipt scan prototype + accuracy test (only if the beta is stable)
- [ ] **Everyone:** decide on the Apple developer account

### Exams (mid Feb – March)

Pause. Platform keeps the app running and answers bug reports only.

### April: Launch

Launch to student associations. Receipt scan and TestFlight if ready.

## Scope

**Beta must have:** email login, groups with invite links, expenses (equal or exact split), balances, debt simplification, settle-up with GiroCode and PayPal.me, delete account, euro only, works in the phone browser.

**If time allows (weeks 5–6):** receipt scan, payment reminder after 3 days.

**Later:** iPhone/Android apps, natural-language entry, multi-currency, voice entry, insights, Zutro link, split by shares (weights; e.g. a couple counts 2).

**Not doing:** holding or moving money, bank connections.

If a week slips, cut from "if time allows" first. The beta date only moves if balances are wrong.

## Rules

- No pushing to `main`. Every change is a pull request with 1 approval and green CI.
- One feature per pull request. A bigger PR is fine if the description guides the reviewer: a reading order (which files first), what each part does, and which files need the most care. Reviews rotate.
- Money is integer cents. Never floats.
- Every task lives on the project board: To do, In progress, Done.
- Weekly 30-minute check-in: what I did, what's next, where I'm stuck.
- Silent for a week? We talk at the next check-in. Nobody does someone else's part.
- New ideas go to the Later list, never into the current week.
