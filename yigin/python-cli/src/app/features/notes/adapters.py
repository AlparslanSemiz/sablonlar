"""SQLite adaptoru: `NoteStore` uygulamasi ve numarali SQL gocleri."""

import re
import sqlite3
from datetime import datetime
from importlib import resources
from pathlib import Path

from app.features.notes.core import Note

_MIGRATION_NAME = re.compile(r"^\d{4}_[a-z0-9_]+\.sql$")


def apply_migrations(conn: sqlite3.Connection) -> list[str]:
    """Uygulanmamis `migrations/NNNN_ad.sql` dosyalarini sirayla uygular.

    Her dosya kendi isleminde calisir; yarim kalan goc kayit birakmaz.
    Uygulananlarin adlarini dondurur.
    """
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations "
        "(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
    )
    done = {row[0] for row in conn.execute("SELECT name FROM schema_migrations")}
    folder = resources.files("app.features.notes").joinpath("migrations")
    files = sorted(
        (item for item in folder.iterdir() if _MIGRATION_NAME.match(item.name)),
        key=lambda item: item.name,
    )
    applied: list[str] = []
    for item in files:
        if item.name in done:
            continue
        record = f"INSERT INTO schema_migrations VALUES ('{item.name}', datetime('now'));"  # noqa: S608
        conn.executescript(f"BEGIN;\n{item.read_text(encoding='utf-8')}\n{record}\nCOMMIT;")
        applied.append(item.name)
    return applied


def open_database(path: Path) -> sqlite3.Connection:
    """Dosyayi acar (gerekirse klasorunu olusturur) ve gocleri uygular."""
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, isolation_level=None)
    apply_migrations(conn)
    return conn


class SqliteNoteStore:
    """`NoteStore` portunun SQLite uygulamasi."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn

    def add(self, text: str, created_at: datetime) -> Note:
        cursor = self._conn.execute(
            "INSERT INTO notes (text, created_at) VALUES (?, ?)",
            (text, created_at.isoformat()),
        )
        if cursor.lastrowid is None:
            raise RuntimeError("SQLite satir kimligi dondurmedi.")
        return Note(id=cursor.lastrowid, text=text, created_at=created_at)

    def list_all(self) -> list[Note]:
        rows = self._conn.execute("SELECT id, text, created_at FROM notes ORDER BY id").fetchall()
        return [
            Note(id=int(row[0]), text=str(row[1]), created_at=datetime.fromisoformat(str(row[2])))
            for row in rows
        ]
