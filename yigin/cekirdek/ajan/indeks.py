"""Arama: JSONL'dan bellekte SQLite FTS5; siralama deterministik (bm25 skoru, sonra kimlik)."""

import re
import sqlite3
from pathlib import Path

from ajan import kayit


def _satirlar(yol: Path | None) -> list[tuple[str, str, str]]:
    """(kimlik, durum, metin): her kayit ve her bulgu bir satir."""
    gecerli = kayit.durumlar(yol)
    out: list[tuple[str, str, str]] = []
    for k in kayit.kayitlar(yol):
        ust = f"{k.get('ajan_tipi', '')} {k.get('gorev', '')} {k.get('rapor', '')}"
        out.append((str(k["id"]), str(k.get("sonuc", "")), ust))
        for b in k.get("bulgular", []):  # type: ignore[attr-defined]
            kimlik = f"{k['id']}/{b['id']}"
            out.append((kimlik, gecerli[kimlik], f"{b['ozet']} {b['kanit']}"))
    return out


def sorgu(metin: str) -> str:
    """Kullanici metni FTS5 sozdizimine kacmaz: her kelime tirnakli (hepsi gecmeli)."""
    kelimeler = re.findall(r"\w+", metin)
    return " ".join('"' + k + '"' for k in kelimeler)


def ara(metin: str, yol: Path | None = None) -> list[tuple[str, float, str]]:
    """[(kimlik, skor, durum)] skor artan (bm25: kucuk daha iyi), esitlikte kimlik artan."""
    q = sorgu(metin)
    if not q:
        return []
    db = sqlite3.connect(":memory:")
    try:
        db.execute("CREATE VIRTUAL TABLE t USING fts5(kimlik UNINDEXED, durum UNINDEXED, metin)")
        db.executemany("INSERT INTO t VALUES (?, ?, ?)", _satirlar(yol))
        sonuc = db.execute(
            "SELECT kimlik, bm25(t), durum FROM t WHERE t MATCH ? ORDER BY bm25(t), kimlik", (q,)
        ).fetchall()
    finally:
        db.close()
    return [(str(a), float(b), str(c)) for a, b, c in sonuc]
