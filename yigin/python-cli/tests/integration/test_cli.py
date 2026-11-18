"""Uctan uca: gercek `main`, gercek gecici veritabani, ortam degiskenleriyle ayar."""

from datetime import UTC, datetime
from pathlib import Path

import pytest

from app.cli import EXIT_ERROR, EXIT_OK, EXIT_USAGE, main


@pytest.fixture(autouse=True)
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("APP_DB_PATH", str(tmp_path / "t.db"))
    monkeypatch.delenv("APP_LOG_LEVEL", raising=False)


def fixed_clock() -> datetime:
    return datetime(2026, 1, 1, 12, 0, 0, tzinfo=UTC)


def test_add_then_list(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["notes", "add", "ilk not"], fixed_clock) == EXIT_OK
    assert main(["notes", "add", "ikinci"], fixed_clock) == EXIT_OK
    capsys.readouterr()
    assert main(["notes", "list", "--limit", "1"], fixed_clock) == EXIT_OK
    out = capsys.readouterr().out
    assert out == "2\t2026-01-01T12:00:00+00:00\tikinci\n"


def test_blank_note_returns_error(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["notes", "add", "  "], fixed_clock) == EXIT_ERROR
    assert "bos olamaz" in capsys.readouterr().err


def test_invalid_config_fails_at_startup(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("APP_LOG_LEVEL", "CHATTY")
    assert main(["notes", "list"], fixed_clock) == EXIT_USAGE
    assert "Yapilandirma hatasi" in capsys.readouterr().err
