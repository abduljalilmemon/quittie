"""Splits and balances, following docs/money-rules.md (sections 1 to 5)."""

import random

import pytest

from app.money import (
    MAX_AMOUNT_CENTS,
    ExpenseLine,
    Payment,
    SharesDoNotAddUp,
    SplitError,
    balances,
    split_equal,
    split_exact,
)

# --- equal split: the table in money-rules.md section 4 ---


@pytest.mark.parametrize(
    ("total", "members", "expected"),
    [
        (1000, ["A", "B", "C"], {"A": 334, "B": 333, "C": 333}),
        (1001, ["A", "B", "C"], {"A": 334, "B": 334, "C": 333}),
        (1002, ["A", "B", "C"], {"A": 334, "B": 334, "C": 334}),
        (1, ["A", "B"], {"A": 1, "B": 0}),
        (999, ["A"], {"A": 999}),
    ],
)
def test_equal_split_matches_the_money_rules_table(total, members, expected):
    assert split_equal(total, members) == expected


def test_leftover_cents_go_to_the_lowest_ids_whatever_the_input_order():
    assert split_equal(1001, ["C", "A", "B"]) == {"A": 334, "B": 334, "C": 333}


def test_equal_split_shares_always_add_up_to_the_total():
    rng = random.Random(1)
    for _ in range(500):
        total = rng.randint(1, 10**7)
        members = list(range(rng.randint(1, 12)))
        shares = split_equal(total, members)
        assert sum(shares.values()) == total
        assert max(shares.values()) - min(shares.values()) <= 1


@pytest.mark.parametrize("members", [[], ["A", "A"]])
def test_equal_split_needs_distinct_participants(members):
    with pytest.raises(SplitError):
        split_equal(1000, members)


@pytest.mark.parametrize("total", [0, -1, MAX_AMOUNT_CENTS + 1, 10.0, "1000", True])
def test_total_must_be_whole_cents_in_range(total):
    with pytest.raises(SplitError):
        split_equal(total, ["A"])


def test_the_girocode_maximum_is_allowed():
    assert split_equal(MAX_AMOUNT_CENTS, ["A"]) == {"A": MAX_AMOUNT_CENTS}


# --- exact split ---


def test_exact_split_keeps_the_typed_shares():
    assert split_exact(1000, [("B", 300), ("A", 700)]) == {"A": 700, "B": 300}


def test_exact_split_allows_a_zero_share():
    assert split_exact(500, [("A", 500), ("B", 0)]) == {"A": 500, "B": 0}


@pytest.mark.parametrize("shares", [[("A", 700), ("B", 299)], [("A", 700), ("B", 301)]])
def test_exact_shares_must_add_up_to_the_total(shares):
    with pytest.raises(SharesDoNotAddUp):
        split_exact(1000, shares)


@pytest.mark.parametrize(
    "shares",
    [
        [("A", 1100), ("B", -100)],  # negative
        [("A", 700.0), ("B", 300)],  # float
        [("A", 500), ("A", 500)],  # same person twice
        [],
    ],
)
def test_exact_split_rejects_invalid_shares(shares):
    with pytest.raises(SplitError):
        split_exact(1000, shares)


# --- balances: money-rules.md section 5 ---


def test_balance_is_paid_minus_owed():
    groceries = ExpenseLine(paid_by="A", amount_cents=1000, shares=split_equal(1000, "ABC"))
    assert balances("ABC", [groceries], []) == {"A": 666, "B": -333, "C": -333}


def test_settlement_moves_balances_toward_zero():
    groceries = ExpenseLine(paid_by="A", amount_cents=1000, shares=split_equal(1000, "ABC"))
    paid_back = Payment(from_id="B", to_id="A", amount_cents=333)
    assert balances("ABC", [groceries], [paid_back]) == {"A": 333, "B": 0, "C": -333}


def test_member_without_expenses_has_balance_zero():
    assert balances(["A", "B"], [], []) == {"A": 0, "B": 0}


def test_payer_does_not_have_to_be_a_participant():
    gift = ExpenseLine(paid_by="A", amount_cents=500, shares={"B": 250, "C": 250})
    assert balances("ABC", [gift], []) == {"A": 500, "B": -250, "C": -250}


@pytest.mark.parametrize(
    ("expenses", "payments"),
    [
        ([ExpenseLine(paid_by="X", amount_cents=100, shares={"A": 100})], []),
        ([ExpenseLine(paid_by="A", amount_cents=100, shares={"X": 100})], []),
        ([], [Payment(from_id="A", to_id="X", amount_cents=100)]),
    ],
)
def test_people_outside_the_group_are_rejected(expenses, payments):
    with pytest.raises(SplitError):
        balances("AB", expenses, payments)


def test_expense_whose_shares_do_not_add_up_is_rejected():
    broken = ExpenseLine(paid_by="A", amount_cents=1000, shares={"A": 500, "B": 499})
    with pytest.raises(SharesDoNotAddUp):
        balances("AB", [broken], [])


def test_payment_to_yourself_is_rejected():
    with pytest.raises(SplitError):
        balances("AB", [], [Payment(from_id="A", to_id="A", amount_cents=100)])


# --- issue #24: every group's balances sum to exactly 0 ---


def random_group(rng: random.Random):
    members = [f"m{i:02d}" for i in range(rng.randint(1, 10))]
    expenses = []
    for _ in range(rng.randint(0, 30)):
        total = rng.choice([1, 2, 99, 100, 1001, rng.randint(1, 10**6), MAX_AMOUNT_CENTS])
        participants = rng.sample(members, rng.randint(1, len(members)))
        if rng.random() < 0.5:
            shares = split_equal(total, participants)
        else:  # exact: cut the total at random points
            cuts = sorted(rng.randint(0, total) for _ in range(len(participants) - 1))
            parts = [b - a for a, b in zip([0, *cuts], [*cuts, total], strict=True)]
            shares = split_exact(total, list(zip(participants, parts, strict=True)))
        expenses.append(ExpenseLine(rng.choice(members), total, shares))
    payments = []
    if len(members) > 1:
        for _ in range(rng.randint(0, 5)):
            a, b = rng.sample(members, 2)
            payments.append(Payment(a, b, rng.randint(1, 10**5)))
    return members, expenses, payments


@pytest.mark.parametrize("seed", range(300))
def test_balances_of_a_random_group_sum_to_zero(seed):
    members, expenses, payments = random_group(random.Random(seed))
    result = balances(members, expenses, payments)
    assert set(result) == set(members)
    assert sum(result.values()) == 0
    assert all(type(cents) is int for cents in result.values())
