"""Tests run against their own database, never the dev database in DATABASE_URL."""

import pytest

from app.db import engine
from tests.conftest import test_database_url


def test_test_database_gets_a_test_suffix():
    url = test_database_url("postgresql+psycopg://quittie:quittie@localhost:5432/quittie")
    assert url.database == "quittie_test"
    assert url.host == "localhost"


def test_a_test_database_is_used_as_it_is():
    url = test_database_url("postgresql+psycopg://quittie:quittie@localhost:5432/quittie_test")
    assert url.database == "quittie_test"


def test_odd_database_names_are_refused():
    with pytest.raises(ValueError):
        test_database_url('postgresql+psycopg://u:p@localhost/x"; DROP DATABASE quittie; --')


def test_the_app_engine_uses_the_test_database():
    assert engine.url.database.endswith("_test")
