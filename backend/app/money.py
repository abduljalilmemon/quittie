"""Splitting expenses and computing balances. Pure functions, no database.

Follows docs/money-rules.md: amounts are int cents, never floats. Member ids only
need to be sortable (UUIDs in the app); sorted order is the stable order for
leftover cents. Errors never contain names, emails or IBANs.
"""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass

# The one definition of the amount limit; models and payments import it from here.
MAX_AMOUNT_CENTS = 99_999_999_999  # EUR 999,999,999.99, the GiroCode (EPC QR) maximum


class SplitError(ValueError):
    """Invalid amounts, shares or members."""


class SharesDoNotAddUp(SplitError):
    """The shares of an expense don't add up to its amount (API code shares_do_not_add_up)."""


@dataclass(frozen=True)
class ExpenseLine:
    paid_by: object
    amount_cents: int
    shares: Mapping[object, int]  # member id -> share in cents


@dataclass(frozen=True)
class Payment:
    """A settlement: from_id paid to_id."""

    from_id: object
    to_id: object
    amount_cents: int


def _is_cents(value: object) -> bool:
    # bool is a subclass of int, so rule it out explicitly.
    return isinstance(value, int) and not isinstance(value, bool)


def check_amount(amount_cents: object) -> None:
    if not _is_cents(amount_cents) or not 1 <= amount_cents <= MAX_AMOUNT_CENTS:
        raise SplitError(f"amount must be whole cents from 1 to {MAX_AMOUNT_CENTS}")


def split_equal[K](total_cents: int, member_ids: Iterable[K]) -> dict[K, int]:
    """Everyone gets total // n; the first (total % n) members by id get 1 cent more."""
    check_amount(total_cents)
    ids = sorted(member_ids)
    if not ids or len(set(ids)) != len(ids):
        raise SplitError("an equal split needs at least one participant, each only once")
    base, remainder = divmod(total_cents, len(ids))
    return {m: base + (1 if i < remainder else 0) for i, m in enumerate(ids)}


def split_exact[K](total_cents: int, shares: Iterable[tuple[K, int]]) -> dict[K, int]:
    """Check typed shares: whole cents, not negative, each person once, sum = total."""
    check_amount(total_cents)
    result: dict[K, int] = {}
    for member_id, cents in shares:
        if member_id in result:
            raise SplitError("each participant may appear only once")
        if not _is_cents(cents) or cents < 0:
            raise SplitError("each share must be whole cents, 0 or more")
        result[member_id] = cents
    if sum(result.values()) != total_cents:
        raise SharesDoNotAddUp("the shares must add up to the total")
    return dict(sorted(result.items()))


MAX_WEIGHT = 10_000


def split_shares[K](total_cents: int, weights: Iterable[tuple[K, int]]) -> dict[K, int]:
    """Split by whole-number weights (1 to MAX_WEIGHT), largest remainder method.

    Everyone gets total * weight // sum_of_weights. The leftover cents go 1 each to the
    largest remainders (total * weight % sum_of_weights); ties go by member id, so equal
    weights give exactly split_equal. Integers only, never floats.
    """
    check_amount(total_cents)
    checked: dict[K, int] = {}
    for member_id, weight in weights:
        if member_id in checked:
            raise SplitError("each participant may appear only once")
        if not _is_cents(weight) or not 1 <= weight <= MAX_WEIGHT:
            raise SplitError(f"each weight must be a whole number from 1 to {MAX_WEIGHT}")
        checked[member_id] = weight
    if not checked:
        raise SplitError("a split by shares needs at least one participant")

    ids = sorted(checked)
    sum_of_weights = sum(checked.values())
    result: dict[K, int] = {}
    remainders: dict[K, int] = {}
    for m in ids:
        result[m], remainders[m] = divmod(total_cents * checked[m], sum_of_weights)
    leftover = total_cents - sum(result.values())  # 0 .. len(ids) - 1
    # sorted() is stable and ids are already in id order, so ties stay in id order.
    for m in sorted(ids, key=lambda m: -remainders[m])[:leftover]:
        result[m] += 1
    return result


def balances[K](
    member_ids: Iterable[K], expenses: Iterable[ExpenseLine], payments: Iterable[Payment]
) -> dict[K, int]:
    """balance = paid - owed + settlements paid - settlements received, per member.

    Positive: others owe you. The result always sums to exactly 0.
    """
    result: dict[K, int] = dict.fromkeys(member_ids, 0)

    def add(member_id, cents: int) -> None:
        if member_id not in result:
            raise SplitError("everyone in an expense or settlement must be a group member")
        result[member_id] += cents

    for expense in expenses:
        check_amount(expense.amount_cents)
        if sum(expense.shares.values()) != expense.amount_cents:
            raise SharesDoNotAddUp("the shares must add up to the total")
        add(expense.paid_by, expense.amount_cents)
        for member_id, cents in expense.shares.items():
            if not _is_cents(cents) or cents < 0:
                raise SplitError("each share must be whole cents, 0 or more")
            add(member_id, -cents)

    for payment in payments:
        check_amount(payment.amount_cents)
        if payment.from_id == payment.to_id:
            raise SplitError("a settlement needs two different members")
        add(payment.from_id, payment.amount_cents)
        add(payment.to_id, -payment.amount_cents)

    if sum(result.values()) != 0:  # cannot happen with the checks above
        raise AssertionError("balances do not sum to 0")
    return result
