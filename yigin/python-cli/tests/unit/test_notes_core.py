"""Saf kural testleri: veritabani yok, sahte store yok."""

from datetime import UTC, datetime, timedelta, timezone

import pytest

from app.features.notes.core import (
    MAX_TEXT_LENGTH,
    InvalidNoteError,
    Note,
    clean_text,
    format_note,
    latest,
    require_utc,
)

NOW = datetime(2026, 1, 2, 3, 4, 5, tzinfo=UTC)


def make_notes(count: int) -> list[Note]:
    return [Note(id=i, text=f"n{i}", created_at=NOW) for i in range(1, count + 1)]


def test_clean_text_collapses_whitespace() -> None:
    assert clean_text("  merhaba \n  dunya\t") == "merhaba dunya"


@pytest.mark.parametrize("raw", ["", "   ", "\n\t"])
def test_clean_text_rejects_blank(raw: str) -> None:
    with pytest.raises(InvalidNoteError):
        clean_text(raw)


def test_clean_text_length_boundary() -> None:
    assert clean_text("a" * MAX_TEXT_LENGTH) == "a" * MAX_TEXT_LENGTH
    with pytest.raises(InvalidNoteError):
        clean_text("a" * (MAX_TEXT_LENGTH + 1))


def test_require_utc_rejects_naive() -> None:
    with pytest.raises(InvalidNoteError):
        require_utc(datetime(2026, 1, 1))  # noqa: DTZ001 - kasitli saat dilimsiz girdi


def test_require_utc_converts_offset() -> None:
    plus_three = timezone(timedelta(hours=3))
    result = require_utc(datetime(2026, 1, 1, 12, 0, tzinfo=plus_three))
    assert result == datetime(2026, 1, 1, 9, 0, tzinfo=UTC)
    assert result.utcoffset() == timedelta(0)


def test_latest_orders_newest_first() -> None:
    assert [n.id for n in latest(make_notes(3), None)] == [3, 2, 1]


def test_latest_applies_limit() -> None:
    assert [n.id for n in latest(make_notes(5), 2)] == [5, 4]


@pytest.mark.parametrize("limit", [0, -1])
def test_latest_rejects_non_positive_limit(limit: int) -> None:
    with pytest.raises(InvalidNoteError):
        latest(make_notes(2), limit)


def test_format_note_is_tab_separated() -> None:
    note = Note(id=7, text="selam", created_at=NOW)
    assert format_note(note) == "7\t2026-01-02T03:04:05+00:00\tselam"
