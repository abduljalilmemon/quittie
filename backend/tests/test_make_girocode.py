import io
from pathlib import Path

import pytest

from scripts import make_girocode
from scripts.make_girocode import OUTPUT_DIR, main, parse_amount_cents

# Standard documentation example IBAN, not a real account.
IBAN = "DE89370400440532013000"
IBAN_TYPED = "de89 3704 0044 0532 0130 00"


def answers(*values):
    """Fake input(): gives the answers in order, ignores the prompt text."""
    it = iter(values)
    return lambda _prompt: next(it)


@pytest.mark.parametrize(
    ("text", "cents"),
    [("12,34", 1234), ("12.34", 1234), ("12", 1200), ("12,5", 1250), (" 0,01 ", 1)],
)
def test_parse_amount_cents(text, cents):
    assert parse_amount_cents(text) == cents


@pytest.mark.parametrize("text", ["", "12.345", "-1", "0", "1.234,56", "12 EUR", "1e3"])
def test_parse_amount_cents_rejects_bad_input(text):
    with pytest.raises(ValueError):
        parse_amount_cents(text)


def test_writes_a_png_and_never_prints_the_iban(tmp_path, capsys):
    code = main(ask=answers("Max Mustermann", IBAN_TYPED, "12,34", "WG Einkauf"), out_dir=tmp_path)
    out, err = capsys.readouterr()

    assert code == 0
    files = list(tmp_path.iterdir())
    assert len(files) == 1
    assert files[0].read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
    assert str(files[0]) in out
    for secret in (IBAN, IBAN_TYPED, "0532013000"):
        assert secret not in out + err
        assert secret not in files[0].name
    assert "Mustermann" not in files[0].name


def test_reminds_to_delete_the_file(tmp_path, capsys):
    main(ask=answers("Max", IBAN, "1", ""), out_dir=tmp_path)
    # Exact sentence: the temp folder name already contains "delete".
    assert "Delete the file after the scan." in capsys.readouterr().out


def test_bad_iban_writes_nothing_and_does_not_echo_it(tmp_path, capsys):
    bad = "DE89370400440532013001"  # checksum wrong
    code = main(ask=answers("Max", bad, "1", ""), out_dir=tmp_path)
    out, err = capsys.readouterr()

    assert code == 1
    assert list(tmp_path.iterdir()) == []
    assert "IBAN" in err
    assert bad not in out + err


def test_bad_amount_writes_nothing(tmp_path, capsys):
    code = main(ask=answers("Max", IBAN, "12.345", ""), out_dir=tmp_path)
    assert code == 1
    assert list(tmp_path.iterdir()) == []
    assert "amount" in capsys.readouterr().err.lower()


def test_failed_write_leaves_no_half_written_file(tmp_path, capsys, monkeypatch):
    class DiskFull(io.FileIO):
        def write(self, data):
            raise OSError(28, "No space left on device")

    monkeypatch.setattr(make_girocode, "open", DiskFull, raising=False)
    code = main(ask=answers("Max", IBAN, "1", ""), out_dir=tmp_path)

    assert code == 1
    assert list(tmp_path.iterdir()) == []
    assert "No space left" in capsys.readouterr().err


def test_output_folder_is_git_ignored():
    assert OUTPUT_DIR == Path(__file__).resolve().parents[1] / "girocodes"
    rules = (OUTPUT_DIR / ".gitignore").read_text().split()
    assert rules == ["*", "!.gitignore"]
