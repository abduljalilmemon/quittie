# Deployment

Owner: `area:platform`. Where we host the FastAPI backend and its PostgreSQL database for staging and the beta (issue "Staging deploy for backend and web app"). Facts checked on **21 Dec 2026** on each provider's own pages (sources at the end). Prices and free plans change often: check again before signing up.

## Recommendation

**Fly.io, region Frankfurt (`fra`): the backend as a Fly Machine, the database as Fly Managed Postgres on the Developer plan.**

- The only option of the three with **EU hosting, automatic backups and a database that doesn't expire**, for about **$5–7 a month** (the $5 monthly allowance covers most of it).
- Cold starts are about **2 seconds**, not about a minute as on Render's free plan. That matters for someone standing at a restaurant table opening a payment link.
- Needs **one credit card** (on the platform owner's account). Deploys run from GitHub Actions with a deploy token, so teammates don't need Fly accounts. That's good, because the Free plan allows only 1 member.

**Fallback if nobody can add a card:** Render free web service (Frankfurt) + Neon free Postgres (Frankfurt). €0, EU, and the database doesn't expire. The cost is ~1-minute cold starts after 15 idle minutes, and only 6 hours of restore history.

## What we need

| Need | Why |
| --- | --- |
| EU region | We store IBANs and names ([girocode.md](girocode.md), GDPR) |
| Backups | "Zero money bugs" is a beta goal; losing data is worse |
| Database lives through the beta | Staging from week 2 (11 Jan) to the end of beta (14 Feb), then launch in April |
| Short cold starts | Payment links are opened on the spot |
| Free or student budget | No income; one card at most |

## Comparison: FastAPI + Postgres

| | **Render** (free) | **Railway** (Free / Hobby) | **Fly.io** (Free plan + card) |
| --- | --- | --- | --- |
| Price | $0 | Free: $0 with $5 usage/month. Hobby: $5/month incl. $5 usage | $5 usage/month with a card; Developer Postgres $4/month counts toward it |
| Backend idle behaviour | Spins down after **15 min** idle; spin-up **about 1 minute** | Free: sleeps after 5–10 min without outbound traffic, wakes on the next request. Hobby: always on | Auto-stop/start; cold start **about 2 s** |
| Free Postgres | 1 GB, **expires after 30 days** (+14 days grace, then deleted) | Free: 0.5 GB single node, sleeps when idle | Developer plan: up to 5 GB, 2 nodes (HA), 20 connections; pauses when no client is connected |
| Backups | **None** on free Postgres | Volume backups **only on Pro** ($20/month) | **Included** in Developer Postgres |
| EU region | Frankfurt | Amsterdam, but **not on Free** ("Railway picks the region"); region choice from Hobby | Frankfurt, Amsterdam |
| Team | Workspace members | Workspace members | Free plan: **1 member only** |
| Catch | DB expiry falls in the middle of the beta | Free can't guarantee EU; backups cost $20/month | Once usage goes over $5, the **whole month** is billed at normal rates (small for us) |

### Why not the others

- **Render (free):** the database expires 30 days after creation. A staging DB created on 11 Jan would be gone by mid-February, during the beta. There are no backups, and cold starts are about a minute. Render's paid plans fix all of this (web service $7 + Postgres from $6 + storage, about $14.50/month with point-in-time recovery). That's a fine upgrade path, but more than twice Fly's cost.
- **Railway:** Free can't pin the EU region, which rules it out for IBANs. Hobby ($5) fixes the region but has no backups. Those need Pro at $20/month.

## Database-only alternatives

If we decide on **Supabase Auth** at kickoff ([PLAN.md](PLAN.md)), its database comes with it:

| | Supabase Free | Neon Free |
| --- | --- | --- |
| Storage | 500 MB per project, then read-only | 1 GB per project |
| Idle | Project **paused after 7 days** of low activity (resume by hand) | Compute sleeps after 5 min, wakes on the next query |
| Backups | None downloadable (export with the CLI yourself) | Restore up to 6 hours back (1 GB of history) + 1 snapshot |
| EU | Central EU (Frankfurt) `eu-central-1`. Pick this one, not the general "Europe" option (it includes London and Zurich) | AWS Frankfurt `aws-eu-central-1` |

The week-long pause makes Supabase Free risky for a staging database nobody touches over the exam break. Even with Supabase Auth, we can keep our own data on Fly Postgres.

## Web frontend

We currently have **two frontends**, and the team hasn't decided which one the beta uses (see [PROGRESS.md](PROGRESS.md)). Hosting differs:

- **`frontend/` (Next.js, owner Shaheryar):** the natural host is **Vercel**. Its Hobby plan is free but **personal / non-commercial only**: fine for a free student beta, to be reviewed if Quittie ever earns money. Set server functions to an EU region (Frankfurt) if they handle personal data.
- **`app/` (Expo web):** `npx expo export --platform web` gives static files. Any static host works for free: Render static sites, Railway static Websites, Vercel.

Whichever is used, the backend's `CORS_ORIGINS` must list its address.

## Next steps (issue "Staging deploy for backend and web app")

1. Agree on the card and spending limit (expected about $5–7/month).
2. Create the Fly app in `fra` and a Developer Postgres cluster; set `DATABASE_URL` and `CORS_ORIGINS` as Fly secrets.
3. Migrations: set `release_command = "alembic upgrade head"` under `[deploy]` in `fly.toml`. Fly runs it in a temporary Machine inside its private network before the new release goes live. (The database is only reachable from Fly's private network, not from a GitHub runner.)
4. GitHub Actions: on merge to `main`, run `fly deploy` with a deploy token stored as a repository secret.
5. Measure the cold start and write it down here (the issue asks for it).
6. Before the beta: try a restore from backup once.

## Sources (checked 21 Dec 2026)

- Render: [Deploy for free](https://render.com/docs/free), [Regions](https://render.com/docs/regions), [Pricing](https://render.com/pricing), [Managed PostgreSQL pricing 2026](https://render.com/articles/managed-postgresql-pricing-2026)
- Railway: [Free plan](https://docs.railway.com/pricing/free-plan), [Plans](https://docs.railway.com/pricing/plans), [Free plan $5 changelog](https://railway.com/changelog/2026-12-04-free-plan-5-dollars), [Regions](https://docs.railway.com/deployments/regions), [Postgres backups](https://docs.railway.com/guides/postgres-backups-restores), [Managed databases](https://railway.com/features/managed-databases)
- Fly.io: [Free plan](https://docs.fly.io/about/free-plan), [Managed Postgres](https://fly.io/mpg/), [Pricing](https://fly.io/pricing/), [Autostop/autostart](https://docs.fly.io/launch/autostop-autostart), [Developer Postgres for $4](https://fly.io/changelog/highly-available-managed-postgres-for-4-a-month/), [App configuration (`release_command`)](https://fly.io/docs/reference/configuration/)
- Supabase: [Pricing](https://supabase.com/pricing), [Billing](https://supabase.com/docs/guides/platform/billing-on-supabase), [Regions](https://supabase.com/docs/guides/platform/regions)
- Neon: [Free plan limits](https://neon.com/faqs/free-plan-limits-and-quotas), [Plans](https://neon.com/docs/introduction/plans), [Regions](https://neon.com/docs/introduction/regions)
- Vercel: [Terms of Service](https://vercel.com/legal/terms), [Pricing](https://vercel.com/pricing)
