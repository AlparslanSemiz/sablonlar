"""Not kullanim durumlari: islem basina bir duz fonksiyon."""

from collections.abc import Callable
from datetime import datetime

from app.features.notes.core import Note, NoteStore, clean_text, latest, require_utc

Clock = Callable[[], datetime]


def add_note(store: NoteStore, clock: Clock, raw_text: str) -> Note:
    """Metni dogrular, zamani damgalar ve saklar."""
    text = clean_text(raw_text)
    return store.add(text, require_utc(clock()))


def list_notes(store: NoteStore, limit: int | None = None) -> list[Note]:
    """Notlari en yeni basta olacak sekilde dondurur."""
    return latest(store.list_all(), limit)
