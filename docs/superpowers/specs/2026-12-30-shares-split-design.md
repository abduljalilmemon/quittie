# Split by shares: design

Status: decided by Jay on 30 Dec 2026. Backend: Jay. Web and mobile screens: Shaheryar and Danish, after the beta. Not in the beta scope ([PLAN.md](../../PLAN.md): "Later").

## Why

On a group trip, a couple counts as 2. Today an expense is split either equally or by exact euro amounts, so the group has to work out the couple's amounts by hand.

## What it does

A third split type, `"shares"`. Each person on the expense gets a whole-number weight, and the amount is split in that ratio. For example, 100,00 € with Anna at 2 (she pays for herself and her partner) and Lea at 1 gives Anna 66,67 € and Lea 33,33 €.

## Goals, non-goals, anti-goals

- **Goals:**
  - Weights typed per expense.
  - The cents always add up to the total.
  - Group balances still sum to 0.
  - Editing keeps the ratio, because the weights are stored.
- **Not now, maybe later:**
  - **A percent mode.** 60 and 40 already work as shares.
  - **Weights saved per group** ("Anna always counts 2").
- **Anti-goals:**
  - No floats, anywhere.
  - Equal weights must never give a different result from an equal split.
  - Existing expenses must not change.
  - A downgrade must never lose cents.

## Approaches

| | Approach | Trade-off | Decision |
| --- | --- | --- | --- |
| A | One `shares` type with whole-number weights; the screen can show it as shares | One rounding rule, one set of tests. Percent needs no own type (60 : 40) | **Picked** |
| B | Separate `percent` and `shares` types | Two rules for the same thing; percent needs decimals (33,3 %) or doesn't add up to 100 | Dropped |
| C | No new type: the screen turns weights into exact cents | No backend change, but the ratio is lost on edit, and every app must round the same way | Dropped |

## How it works (decided)

- **Request:** `"split": { "type": "shares", "shares": [ { "user_id": "…", "weight": 2 }, … ] }`.
  - **Weights:** a whole number from 1 to 10,000. Booleans, decimals and strings are refused.
  - **People:** at least 1, nobody twice. Someone who isn't part of the expense is left out, never sent with weight 0.
- **Rounding:** the largest remainder method from [money-rules.md](../../money-rules.md), with integers only.
  1. Each person first gets `amount * weight // sum_of_weights`.
  2. The leftover cents go 1 each to the people with the largest `amount * weight % sum_of_weights`.
  3. Ties go by member id, so equal weights give exactly the same result as `split_equal`.
- **Storage:** a nullable `weight` column on `expense_shares`, next to `amount_cents`. It's empty for equal and exact splits.
- **Migration:**
  - It adds the column with a 1–10,000 check, and adds `'shares'` to `known_split_type`.
  - **Upgrade** leaves existing rows unchanged.
  - **Downgrade** turns shares expenses into `exact`, keeping their cents, then drops the column.
- **Response:** every share has `weight`. It's the number for shares expenses and `null` otherwise.
- **Editing:** `PUT` replaces the whole split. Changing the type clears the old weights.
- **Web and mobile:** the current web form treats every type except `"equal"` as `"exact"`, so it would open a shares expense with empty amounts. Both apps must support `"shares"` before anyone can create one there. api.md says so.

## Smaller calls (by Claude)

- **Weight 0 and negative weights** are refused, not ignored.
- **The total of all weights** is not capped beyond the 1–10,000 per person.
- **`weight` is always in the response**, as `null` for equal and exact splits, so clients don't have to check whether the field exists.
- **No database check** that weights appear only on shares expenses. The check would span two tables. The code writes weights only for shares, and a test checks this.

## Tests

- **Money function:**
  - random amounts and weights always add up to the total;
  - equal weights give the same result as `split_equal`;
  - ties go by member id;
  - 1 cent for several people;
  - the maximum amount;
  - bad weights are refused.
- **Balances:** groups that include shares expenses still sum to 0.
- **API:**
  - create, read and edit, including a type change that clears the weights;
  - bad bodies give 422 on `split`.
- **Migration:**
  - upgrade leaves equal and exact expenses unchanged;
  - downgrade turns a shares expense into exact with the same cents;
  - upgrade again.

## Before opening the PR (after the beta)

1. **Merge `main`** into `feat/shares-split` and fix any conflicts. `docs/PROGRESS.md` and `docs/api.md` change often.
2. **Check that Alembic has only one head:** run `uv run alembic heads` in `backend/`. It must print exactly one revision. If `main` added a migration meanwhile, set this migration's `down_revision` to the newest one on `main`.
3. **Run all checks again** in `backend/`: `uv run ruff check .`, `uv run ruff format --check .`, `uv run alembic upgrade head` and `uv run pytest`.
4. **Update the "Last updated" date** in `docs/PROGRESS.md`.
