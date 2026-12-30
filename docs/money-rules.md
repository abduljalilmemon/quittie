# Money rules

These rules apply to every part of Quittie: database, API, app and tests. If code breaks one of them, it's a bug.

## 1. Amounts are integer cents

- Every amount is a whole number of **euro cents**. €12.34 is `1234`.
- **Postgres:** `BIGINT` (not `INTEGER`, not `NUMERIC`, not `REAL`/`FLOAT`).
- **Python:** `int`. Never `float`.
- **TypeScript:** `number` that is always a whole number (`Number.isInteger(x)`). Safe up to 2^53, far more than we need.
- **API (JSON):** amounts are integers in cents, in fields ending in `_cents`, for example `"amount_cents": 1234`.

### Turning user input into cents

Parse the text, don't do maths on a float:

- Python: `Decimal("12.34") * 100` and then check that it's a whole number, or split the string on the decimal separator.
- TypeScript: split the string on `,` or `.` and build the cents from the two parts. **Never** `Math.round(parseFloat(s) * 100)`, because floats can't store most decimals exactly (`1.005 * 100` gives `100.49999999999999`).
- Accept both `12,34` (German) and `12.34`. Reject more than 2 decimal places.

### Showing cents to the user

Format only at the very end, for display: `new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cents / 100)`. Dividing by 100 *for display only* is fine. Never store or send the result.

## 2. Currency: EUR only

- Every amount is in EUR for now. We don't store a currency per expense yet.
- The API rejects any other currency.
- Multi-currency is on the Later list in [PLAN.md](PLAN.md). When it comes, it needs its own design (exchange rates, which currency balances are in), not a quick patch.

## 3. Limits

- An expense amount must be **greater than 0** and at most **99,999,999,999 cents** (€999,999,999.99, the maximum a GiroCode can carry). In practice, the API may set a lower limit.
- Refunds or corrections are their own expenses or settle-ups, not negative amounts.

## 4. Splitting an expense

An expense has a **total**, **one payer**, and a list of **participants** with each one's **share**. The shares **must add up to exactly the total**. The backend checks this and rejects the expense if they don't.

### Stable order

Whenever rounding needs a tie-breaker, participants are sorted by **member id, ascending**. The same expense always splits the same way, whoever submits it and in whatever order the app sends the participants.

### Equal split

```
base      = total // n          (integer division)
remainder = total - base * n    (always 0 .. n-1)
```

Everyone gets `base`. The **first `remainder` participants in stable order** get **1 extra cent** each.

| Total | People (by id) | Shares |
| --- | --- | --- |
| 1000 (€10.00) | A, B, C | A 334, B 333, C 333 |
| 1001 (€10.01) | A, B, C | A 334, B 334, C 333 |
| 1002 (€10.02) | A, B, C | 334 each |
| 1 (€0.01) | A, B | A 1, B 0 |

In Python:

```python
def split_equal(total_cents: int, member_ids: list) -> dict:
    ids = sorted(member_ids)
    base, remainder = divmod(total_cents, len(ids))
    return {m: base + (1 if i < remainder else 0) for i, m in enumerate(ids)}
```

> **Known trade-off:** with this rule, the member with the lowest id pays the extra cent more often, at most 1 cent per expense. We accept that for the beta because it is simple and easy to test. If it ever matters, start the extra cents at a position that rotates with the expense id. That is still deterministic.

### Exact split

The user types each share. The backend checks that the shares add up to the total and that none is negative. No rounding happens.

### Split by shares (weights)

Each participant has a **whole-number weight** from 1 to 10,000. For example, someone who pays for their partner too counts 2. Someone who isn't part of the expense is left out; nobody has weight 0. The split uses the **largest remainder** method, with integers only:

```
W         = sum of all weights
share     = total * weight // W     (integer division: rounded down)
remainder = total * weight %  W     (how much was rounded away, in 1/W cents)
leftover  = total - sum of shares   (always 0 .. n-1)
```

The **`leftover` participants with the largest `remainder`** get **1 extra cent** each. Equal remainders go by stable order (member id). So **equal weights always give exactly the equal split**.

Worked example: 10.00 € (1000), weights A 1, B 2, C 4, so W = 7:

| | A (1) | B (2) | C (4) | Sum |
| --- | --- | --- | --- | --- |
| `1000 * weight` | 1000 | 2000 | 4000 | |
| `// 7` (rounded down) | 142 | 285 | 571 | 998 |
| `% 7` (remainder) | 6 | 5 | 3 | |
| leftover 1000 − 998 = **2**, to the largest remainders | +1 | +1 | | |
| **Share** | **143** | **286** | **571** | **1000** |

Here A, with the lowest weight, gets an extra cent before C. Only the remainders decide, not the weights. More examples:

| Total | Weights (by id) | Shares | Why |
| --- | --- | --- | --- |
| 10000 (€100.00) | A 2, B 1 | A 6667, B 3333 | remainders 2 and 1: A gets the cent |
| 10 | A 1, B 2 | A 3, B 7 | remainders 1 and 2: B gets the cent, not the lower id |
| 10 | A 1, B 3 | A 3, B 7 | remainders 2 and 2: a tie, so the lower id A gets it |
| 1001 | A 3, B 3, C 3 | A 334, B 334, C 333 | the same as the equal split |

In Python (`split_shares` in `backend/app/money.py`):

```python
def split_shares(total_cents: int, weights: dict) -> dict:
    ids = sorted(weights)
    w = sum(weights.values())
    shares = {m: total_cents * weights[m] // w for m in ids}
    leftover = total_cents - sum(shares.values())
    # sorted() is stable: equal remainders stay in id order
    for m in sorted(ids, key=lambda m: -(total_cents * weights[m] % w))[:leftover]:
        shares[m] += 1
    return shares
```

Never multiply by a float ratio such as `weight / W`: at large amounts the result is off by a cent.

Maybe later: a percent mode (60 % / 40 % already works as weights 60 and 40), and weights saved per group.

## 5. Balances

- For each member in a group: `balance = paid - owed + settle-ups paid - settle-ups received`, all in cents.
- Positive means others owe you money. Negative means you owe.
- **Invariant:** the balances of a group **always add up to exactly 0**. CI tests this with random groups and expenses (see [PLAN.md](PLAN.md)). If it ever fails, it is a release-blocking bug.
- Deleting an account must not change any balance. Past expenses keep the member as "Deleted user".

## 6. Debt simplification

- Input: the group's balances (integer cents, summing to 0). Output: a list of transfers `(from, to, amount_cents)`, all amounts > 0.
- After applying the transfers, every balance must be exactly 0.
- When there's a choice, prefer fewer transfers. Break ties in stable order so the same balances always give the same transfers.
