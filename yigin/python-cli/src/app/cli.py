"""CLI girisi ve baglama noktasi: bagimliliklar yalniz burada birbirine baglanir."""

import argparse
import logging
import sys
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import TextIO

from pydantic import ValidationError

from app.features.notes.adapters import SqliteNoteStore, open_database
from app.features.notes.core import NoteStore, format_note
from app.features.notes.use_cases import Clock, add_note, list_notes
from app.shared.config import load_settings
from app.shared.errors import AppError

EXIT_OK = 0
EXIT_ERROR = 1
EXIT_USAGE = 2


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _write(stream: TextIO, message: str) -> None:
    stream.write(message + "\n")


def build_parser() -> argparse.ArgumentParser:
    """`app notes add|list` komut agacini kurar."""
    parser = argparse.ArgumentParser(prog="app", description="Not defteri ornek CLI.")
    groups = parser.add_subparsers(dest="group", required=True)
    notes = groups.add_parser("notes", help="Notlar").add_subparsers(dest="action", required=True)
    notes.add_parser("add", help="Not ekle").add_argument("text", help="Not metni")
    listing = notes.add_parser("list", help="Notlari listele")
    listing.add_argument("--limit", type=int, default=None, help="En yeni N not")
    return parser


def _run(args: argparse.Namespace, store: NoteStore, clock: Clock) -> int:
    if args.action == "add":
        note = add_note(store, clock, str(args.text))
        _write(sys.stdout, f"Eklendi: {note.id}")
        return EXIT_OK
    limit = None if args.limit is None else int(args.limit)
    for note in list_notes(store, limit):
        _write(sys.stdout, format_note(note))
    return EXIT_OK


def main(argv: Sequence[str] | None = None, clock: Clock = _utc_now) -> int:
    """Ayarlari dogrular, bagimliliklari baglar ve komutu calistirir."""
    args = build_parser().parse_args(argv)
    try:
        settings = load_settings()
    except ValidationError as error:
        _write(sys.stderr, f"Yapilandirma hatasi:\n{error}")
        return EXIT_USAGE
    logging.basicConfig(level=settings.log_level)
    conn = open_database(settings.db_path)
    try:
        return _run(args, SqliteNoteStore(conn), clock)
    except AppError as error:
        _write(sys.stderr, f"Hata: {error}")
        return EXIT_ERROR
    finally:
        conn.close()
