"""Entegrasyon testleri: gercek gecici SQLite dosyasi, mock yok."""

import sqlite3
from datetime import UTC, datetime
from pathlib import Path

from app.features.notes.adapters import SqliteNoteStore, apply_migrations, open_database

STAMP = datetime(2026, 3, 4, 5, 6, 7, tzinfo=UTC)


def test_migrations_apply_in_order_and_only_once(tmp_path: Path) -> None:
    conn = sqlite3.connect(tmp_path / "m.db", isolation_level=None)
    first = apply_migrations(conn)
    second = apply_migrations(conn)
    assert first == ["0001_create_notes.sql", "0002_index_notes_created_at.sql"]
    assert second == []
    recorded = [r[0] for r in conn.execute("SELECT name FROM schema_migrations ORDER BY name")]
    assert recorded == first
    conn.close()


def test_store_roundtrip_preserves_timezone(tmp_path: Path) -> None:
    conn = open_database(tmp_path / "n.db")
    store = SqliteNoteStore(conn)
    added = store.add("merhaba", STAMP)
    assert added.id == 1
    assert store.list_all() == [added]
    assert store.list_all()[0].created_at.tzinfo is not None
    conn.close()


def test_data_survives_reopen_and_ids_increase(tmp_path: Path) -> None:
    path = tmp_path / "klasor" / "n.db"
    conn = open_database(path)
    SqliteNoteStore(conn).add("bir", STAMP)
    conn.close()
    conn = open_database(path)
    store = SqliteNoteStore(conn)
    second = store.add("iki", STAMP)
    assert second.id == 2
    assert [n.text for n in store.list_all()] == ["bir", "iki"]
    conn.close()
