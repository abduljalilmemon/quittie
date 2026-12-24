# Contributing to Quittie

We are three people (owners decided 23 Dec 2026, see [docs/PLAN.md](docs/PLAN.md)): Shaheryar owns the web frontend (`area:frontend`), Jay owns the backend, payments, platform and AI (`area:backend`, `area:platform`), and Danish owns the mobile app in `mobile/` (`area:mobile`; Expo, Android first, separate from the web beta). You write your own area's code. Help others with hints and reviews, not by taking over their feature.

## Workflow

1. Pick an issue from the project board and move it to **In progress**.
2. Create a branch from the latest `main`.
3. Open a pull request early (a draft is fine). Fill in the template.
4. Update docs/PROGRESS.md in your PR: add one line under "Done" (date, PR link, what it does).
5. Get **1 approval** and **green CI**, then merge it yourself (squash merge).
6. Delete the branch. The issue moves to **Done**.

Nobody pushes to `main` directly.

## Branch names

`<type>/<short-description>`, lowercase with dashes. Types are the same as for commits (below).

```
feat/group-invite-link
fix/split-rounding
chore/repo-foundation
docs/api-contract
```

## Pull requests: one feature each

- One feature or fix per PR. Unrelated changes go in their own PR.
- Size: a bigger PR is fine if the description **guides the reviewer**: a reading order (which files first), what each part does, and which files need the most care.
- Smaller is still easier to review: split when the parts make sense on their own.
- Reviews rotate. Review within one day if you can. Ask questions rather than rewrite.

## Commit messages: Conventional Commits

```
<type>(<optional scope>): <short summary in present tense>
```

| Type | Use for |
| --- | --- |
| `feat` | A new feature |
| `fix` | A bug fix |
| `docs` | Documentation only |
| `test` | Adding or fixing tests |
| `refactor` | Code change that neither fixes a bug nor adds a feature |
| `chore` | Tooling, dependencies, repo setup |
| `ci` | GitHub Actions changes |

Scopes are usually the area: `frontend`, `backend`, `platform`. Examples:

```
feat(backend): add equal split with leftover cents
fix(frontend): show amounts with two decimals
ci: run pytest only when backend has code
```

Since we squash merge, the **PR title** becomes the commit on `main`, so write the PR title in this format too.

## Rules that are not up for debate

- **Money is integer cents. Never floats.** Read [docs/money-rules.md](docs/money-rules.md).
- **The web app must work in phone browsers** (Safari on iPhone, Chrome on Android). The beta is web-first, built with Next.js in `frontend/`.
- **Only Shaheryar edits `frontend/`** (team decision, 21 Dec 2026) **and only Danish edits `mobile/`** (23 Dec 2026). Everyone else reviews and suggests.
- **No secrets in the repo.** Use `.env` (ignored) and keep an `.env.example` with dummy values.
- **No personal data** (names, emails, IBANs) in logs, error reports or test fixtures.
