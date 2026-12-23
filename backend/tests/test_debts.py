"""Debt simplification (docs/money-rules.md section 6, issue #28)."""

import random
from itertools import combinations

import pytest

from app.debts import EXACT_LIMIT, Transfer, simplify_debts, simplify_greedy


def apply(balances: dict, transfers: list[Transfer]) -> dict:
    """Balances after the transfers: paying raises your balance, receiving lowers it."""
    after = dict(balances)
    for t in transfers:
        after[t.from_id] += t.amount_cents
        after[t.to_id] -= t.amount_cents
    return after


def assert_settles(balances: dict, transfers: list[Transfer]) -> None:
    assert all(v == 0 for v in apply(balances, transfers).values())
    assert all(type(t.amount_cents) is int and t.amount_cents > 0 for t in transfers)
    assert all(t.from_id != t.to_id for t in transfers)


def fewest_transfers(balances: dict) -> int:
    """Brute force: non-zero people minus the most zero-sum groups they split into."""
    people = [v for v in balances.values() if v != 0]

    def most_groups(values: tuple) -> int:
        if not values:
            return 0
        first, rest = values[0], values[1:]
        best = 0
        for size in range(len(rest) + 1):
            for others in combinations(range(len(rest)), size):
                if first + sum(rest[i] for i in others) == 0:
                    left = tuple(v for i, v in enumerate(rest) if i not in others)
                    best = max(best, 1 + most_groups(left))
        return best

    return len(people) - most_groups(tuple(people))


def test_settled_group_needs_no_transfers():
    assert simplify_debts({"A": 0, "B": 0}) == []
    assert simplify_debts({}) == []


def test_one_debtor_pays_one_creditor():
    assert simplify_debts({"A": 500, "B": -500}) == [Transfer("B", "A", 500)]


def test_group_of_6_with_many_expenses():
    # (payer, {participant: share}) for a weekend trip of 6 people.
    expenses = [
        ("A", {"A": 2000, "B": 2000, "C": 2000, "D": 2000, "E": 2000, "F": 2000}),
        ("B", {"B": 1500, "C": 1500}),
        ("C", {"A": 999, "B": 999, "C": 999, "D": 1003}),
        ("D", {"D": 4500, "E": 4500, "F": 4500}),
        ("E", {"A": 301, "B": 300, "C": 300, "D": 300, "E": 300, "F": 300}),
        ("F", {"A": 2500, "F": 2500}),
        ("A", {"B": 1234, "C": 766}),
        ("B", {"E": 800, "F": 700}),
        ("C", {"C": 1, "D": 1, "E": 1}),
        ("D", {"A": 5000}),
    ]
    balances = dict.fromkeys("ABCDEF", 0)
    for payer, shares in expenses:
        balances[payer] += sum(shares.values())
        for member, cents in shares.items():
            balances[member] -= cents
    assert sum(balances.values()) == 0

    transfers = simplify_debts(balances)
    assert_settles(balances, transfers)
    assert len(transfers) == fewest_transfers(balances)
    assert len(transfers) <= 5


def test_exact_method_beats_greedy():
    balances = {"A": 5, "B": 4, "C": 3, "D": -7, "E": -5}
    greedy = simplify_greedy(balances)
    exact = simplify_debts(balances)
    assert_settles(balances, greedy)
    assert_settles(balances, exact)
    assert len(greedy) == 4
    assert len(exact) == 3
    assert Transfer("E", "A", 5) in exact


def test_same_balances_give_the_same_transfers_in_any_order():
    balances = {"A": 700, "B": -300, "C": 200, "D": -400, "E": 100, "F": -300}
    expected = simplify_debts(balances)
    items = list(balances.items())
    rng = random.Random(7)
    for _ in range(20):
        rng.shuffle(items)
        assert simplify_debts(dict(items)) == expected


def random_balances(rng: random.Random, size: int) -> dict:
    values = [rng.choice([0, rng.randint(-5000, 5000), rng.randint(-50, 50)]) for _ in range(size)]
    values.append(-sum(values))
    ids = [f"m{i:02d}" for i in range(len(values))]
    return dict(zip(ids, values, strict=True))


def hidden_subgroups(rng: random.Random) -> dict:
    """1 to 3 zero-sum subgroups mixed together: where greedy can miss the fewest."""
    values = []
    for _ in range(rng.randint(1, 3)):
        part = [rng.randint(-900, 900) for _ in range(rng.randint(1, 3))]
        values += [*part, -sum(part)]
    rng.shuffle(values)
    return {f"m{i:02d}": v for i, v in enumerate(values)}


@pytest.mark.parametrize("seed", range(200))
def test_random_small_group_gets_the_fewest_transfers(seed):
    rng = random.Random(seed)
    balances = hidden_subgroups(rng) if seed % 2 else random_balances(rng, rng.randint(1, 8))
    transfers = simplify_debts(balances)
    assert_settles(balances, transfers)
    assert len(transfers) == fewest_transfers(balances)


@pytest.mark.parametrize("seed", range(20))
def test_random_large_group_is_settled(seed):
    rng = random.Random(seed)
    balances = random_balances(rng, EXACT_LIMIT + rng.randint(1, 30))
    transfers = simplify_debts(balances)
    assert_settles(balances, transfers)
    assert len(transfers) < sum(1 for v in balances.values() if v != 0)


@pytest.mark.parametrize(
    "balances",
    [
        {"A": 100, "B": -99},  # sums to 1, not 0
        {"A": 1.5, "B": -1.5},  # floats
        {"A": True, "B": -1},  # bool is not cents
    ],
)
def test_invalid_balances_are_rejected(balances):
    with pytest.raises(ValueError):
        simplify_debts(balances)
