---
name: quittie-pr-review
description: Review a Quittie pull request against the team's checklist (money in integer cents with the leftover-cent rule, no floats, PR size, tests, web build, no secrets or IBANs in logs, PR template, area label). Use when asked to review a Quittie PR, branch or diff, or before opening one.
---

# Quittie PR review

Review the PR (or the current branch against `main`) with the checklist below. Read what it points to; don't review from memory:
[CLAUDE.md](../../../CLAUDE.md), [CONTRIBUTING.md](../../../CONTRIBUTING.md), [docs/money-rules.md](../../../docs/money-rules.md), [docs/girocode.md](../../../docs/girocode.md).

Get the facts first:

```sh
gh pr view <number> --json title,body,labels,additions,deletions,files
gh pr diff <number>
gh pr checks <number>
```

## Checklist

1. **Money is integer cents.** Amounts are `int` (Python), `BIGINT` (Postgres), whole-number `number` (TS), JSON fields end in `_cents`. Display formatting happens only at the very end.
2. **No floats for money.** Flag `float(`, `Decimal` results stored as float, `parseFloat`, `* 100` / `/ 100` on stored values, `round(` on amounts, `REAL`/`NUMERIC` columns for money.
3. **Leftover-cent rule.** Uneven splits: `base, rest = divmod(total, n)`; the first `rest` members **sorted by member id** get 1 extra cent. Shares must add up to exactly the total. Group balances must still sum to 0. Look for a test with an uneven split (e.g. 1000 cents / 3).
4. **Size.** One feature per PR. A big PR is fine if its description guides the reviewer: a reading order, what each part does, and which files need the most care. If it's big without that, ask for it; if it mixes unrelated changes, suggest how to split it.
5. **Tests.** New behaviour has tests; bug fixes have a test that fails without the fix. CI (`backend`, `frontend`) is green.
6. **Works on web.** The beta is web-first (iPhone users use Safari).
   - `frontend/` (Next.js): `npm run build` still works, and screens work in a phone browser (Safari on iPhone).
   - Only Shaheryar changes files in `frontend/`. A PR from anyone else that touches it is **blocked**.
7. **No secrets or personal data.** No keys, tokens or real `.env` files committed. No IBANs, PayPal names, emails or names in logs, Sentry events, error messages or test fixtures. Tests use the example IBAN `DE89370400440532013000`.
8. **PR template filled.** "What and why", "How I tested it" and the checklist are filled in, not left as the empty template. An issue is linked (`Closes #…`) if there is one.
9. **Area label set.** Exactly the area(s) the change touches: `area:frontend`, `area:backend`, `area:platform`.
10. **Stays in the author's area.** Changes to another owner's folder need that owner's review.

## How to report

- Start with a one-line verdict: **ready**, **needs changes**, or **blocked** (and why).
- Then one line per checklist item: ✅, ❌ (with file:line and the concrete fix) or ➖ (not relevant).
- Money and secrets problems always come first and always block.
- Be specific and kind: ask questions rather than rewrite someone's feature. Never push to their branch unless they ask.
- Don't approve or merge on GitHub yourself; the human reviewer does that.
