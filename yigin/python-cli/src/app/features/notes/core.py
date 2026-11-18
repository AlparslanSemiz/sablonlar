"""Not alani: saf kurallar ve `NoteStore` portu. Burada G/S import edilmez."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Protocol

from app.shared.errors import AppError

MAX_TEXT_LENGTH = 280


class InvalidNoteError(AppError):
    """Not kurallarindan biri ihlal edildi."""


@dataclass(frozen=True, slots=True)
class Note:
    """Kayitli bir not. Sinirdan gecen duz veridir."""

    id: int
    text: str
    created_at: datetime


class NoteStore(Protocol):
    """Port: notlarin saklandigi yer. Cekirdek tanimlar, adaptor uygular."""

    def add(self, text: str, created_at: datetime) -> Note:
        """Yeni notu saklar ve kimligiyle dondurur."""
        ...

    def list_all(self) -> list[Note]:
        """Tum notlari eskiden yeniye dondurur."""
        ...


def clean_text(raw: str) -> str:
    """Bosluklari duzeltir; bos ya da cok uzun metni reddeder."""
    text = " ".join(raw.split())
    if not text:
        raise InvalidNoteError("Not metni bos olamaz.")
    if len(text) > MAX_TEXT_LENGTH:
        raise InvalidNoteError(f"Not en fazla {MAX_TEXT_LENGTH} karakter olabilir.")
    return text


def require_utc(moment: datetime) -> datetime:
    """Saat dilimsiz zamani reddeder; zamanlar UTC saklanir."""
    if moment.tzinfo is None or moment.utcoffset() is None:
        raise InvalidNoteError("Zaman saat dilimli olmali.")
    return moment.astimezone(UTC)


def latest(notes: list[Note], limit: int | None) -> list[Note]:
    """En yeni `limit` notu, en yeni basta olacak sekilde dondurur."""
    if limit is not None and limit < 1:
        raise InvalidNoteError("Sinir en az 1 olmali.")
    newest_first = sorted(notes, key=lambda note: note.id, reverse=True)
    return newest_first if limit is None else newest_first[:limit]


def format_note(note: Note) -> str:
    """Bir notu tek satirlik cikti metnine cevirir."""
    stamp = note.created_at.isoformat(timespec="seconds")
    return f"{note.id}\t{stamp}\t{note.text}"
