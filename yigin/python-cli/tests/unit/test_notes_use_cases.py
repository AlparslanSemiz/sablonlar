"""Kullanim durumu testleri: bellek ici sahte store ile."""

from datetime import UTC, datetime

import pytest

from app.features.notes.core import InvalidNoteError, Note
from app.features.notes.use_cases import add_note, list_notes

FIXED = datetime(2026, 5, 6, 7, 8, 9, tzinfo=UTC)


class FakeStore:
    def __init__(self) -> None:
        self.notes: list[Note] = []

    def add(self, text: str, created_at: datetime) -> Note:
        note = Note(id=len(self.notes) + 1, text=text, created_at=created_at)
        self.notes.append(note)
        return note

    def list_all(self) -> list[Note]:
        return list(self.notes)


def clock() -> datetime:
    return FIXED


def test_add_note_cleans_text_and_stamps_time() -> None:
    store = FakeStore()
    note = add_note(store, clock, "  ilk   not ")
    assert note == Note(id=1, text="ilk not", created_at=FIXED)
    assert store.notes == [note]


def test_add_note_rejects_blank_without_touching_store() -> None:
    store = FakeStore()
    with pytest.raises(InvalidNoteError):
        add_note(store, clock, "   ")
    assert store.notes == []


def test_add_note_rejects_naive_clock() -> None:
    store = FakeStore()
    with pytest.raises(InvalidNoteError):
        add_note(store, lambda: datetime(2026, 1, 1), "x")  # noqa: DTZ001
    assert store.notes == []


def test_list_notes_returns_newest_first_with_limit() -> None:
    store = FakeStore()
    for text in ("a", "b", "c"):
        add_note(store, clock, text)
    assert [n.text for n in list_notes(store)] == ["c", "b", "a"]
    assert [n.text for n in list_notes(store, 1)] == ["c"]
