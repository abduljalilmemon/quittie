"""Debt simplification: who pays whom so that every balance becomes 0 (issue #28).

Follows docs/money-rules.md section 6. Pure function, no database. Amounts are int cents.

The fewest transfers for n non-zero balances is n minus the largest number of groups
the balances split into where each group sums to 0 (a group of k people settles in
k - 1 transfers). Finding that split is exact but takes about 2^n * n steps, so:

- up to EXACT_LIMIT non-zero balances: exact, the fewest transfers;
- above it: greedy (biggest debtor pays biggest creditor). Never more than n - 1
  transfers, but sometimes more than the fewest.

EXACT_LIMIT = 12, picked by measuring the worst case (no zero-sum subgroups) with
Python 3.12 on an Intel laptop CPU: 10 balances 1.8 ms, 12 8 ms, 14 37 ms, 16 160 ms,
17 350 ms. Each extra balance doubles the time. The dashboard computes this for every
group you're in, so a group must stay cheap; 12 covers the beta's groups (5 to 10).

Ties are broken by member id, so the same balances always give the same transfers,
whatever the input order.
"""

from collections.abc import Mapping
from dataclasses import dataclass

EXACT_LIMIT = 12


@dataclass(frozen=True, order=True)
class Transfer:
    """from_id pays to_id amount_cents (always > 0)."""

    from_id: object
    to_id: object
    amount_cents: int


def _checked(balances: Mapping) -> list[tuple[object, int]]:
    """Non-zero balances sorted by member id. Raises ValueError for bad input."""
    for cents in balances.values():
        if not isinstance(cents, int) or isinstance(cents, bool):
            raise ValueError("balances must be whole cents (int)")
    if sum(balances.values()) != 0:
        raise ValueError("balances must sum to 0")
    return sorted((m, c) for m, c in balances.items() if c != 0)


def _greedy(people: list[tuple[object, int]]) -> list[Transfer]:
    """Biggest debtor pays biggest creditor, ties by member id, until all are 0."""
    left = dict(people)
    transfers = []
    while any(left.values()):
        debtor = min(left, key=lambda m: (left[m], m))  # most negative first
        creditor = min(left, key=lambda m: (-left[m], m))  # most positive first
        amount = min(-left[debtor], left[creditor])
        transfers.append(Transfer(debtor, creditor, amount))
        left[debtor] += amount
        left[creditor] -= amount
    return transfers


def _zero_sum_groups(values: list[int]) -> list[list[int]]:
    """Split indices 0..n-1 into the most groups that each sum to 0 (subset DP)."""
    n = len(values)
    full = (1 << n) - 1
    total = [0] * (full + 1)
    best = [0] * (full + 1)  # most zero-sum groups a subset can be split into
    for mask in range(1, full + 1):
        low = mask & -mask
        total[mask] = total[mask ^ low] + values[low.bit_length() - 1]
        most, rest = 0, mask
        while rest:
            bit = rest & -rest
            most = max(most, best[mask ^ bit])
            rest ^= bit
        best[mask] = most + (total[mask] == 0)

    # Walk back from the full set, removing one member at a time along a best path.
    # Each time the members still left sum to 0, the ones removed since form a group.
    groups, current, mask = [], [], full
    while mask:
        need = best[mask] - (total[mask] == 0)
        i = next(i for i in range(n) if mask >> i & 1 and best[mask ^ 1 << i] == need)
        current.append(i)
        mask ^= 1 << i
        if total[mask] == 0:
            groups.append(current)
            current = []
    return groups


def simplify_greedy(balances: Mapping) -> list[Transfer]:
    """Greedy only. Used above EXACT_LIMIT; public so tests can compare."""
    return sorted(_greedy(_checked(balances)))


def simplify_debts(balances: Mapping) -> list[Transfer]:
    """Transfers that bring every balance to 0, as few as possible (see module docstring).

    balances: member id -> cents, positive = others owe them. Must sum to 0.
    Returns transfers sorted by (from_id, to_id), each with amount_cents > 0.
    """
    people = _checked(balances)
    if len(people) > EXACT_LIMIT:
        return sorted(_greedy(people))
    transfers = []
    for group in _zero_sum_groups([cents for _, cents in people]):
        transfers += _greedy([people[i] for i in sorted(group)])
    return sorted(transfers)
