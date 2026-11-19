"""Maskeleme: gizli alan adları, e-posta/telefon ve bilinen sır önekleri -> ***."""
from __future__ import annotations

import re
from typing import cast

MASKE = "***"
ALAN = re.compile(r"(token|secret|password|passwd|sifre|şifre|parola|api[_-]?key|private[_-]?key|anahtar)", re.I)
EPOSTA = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
# Sıra önemli: Bearer önce (arkasındaki jeton ayrıca da eşleşebilir), telefon en sonda.
SIRLAR = (
    re.compile(r"\bBearer\s+[A-Za-z0-9._~+/=-]{8,}", re.I),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{20,}"),
    re.compile(r"\bsk-[A-Za-z0-9_-]{16,}"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]*){0,2}"),
)
# Telefon: + ile ya da başında 0 ile başlar; tarih (2026-11-19, 19.11.2026, 01-02-2026) ve uzun sayı/özet değildir.
TELEFON = re.compile(
    r"(?<![\w.:+/-])(?!\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}-\d\d-\d\d)"
    r"(?:\+\d{1,3}|0)[\s\-()]*\d[\d\s\-()]{5,}\d(?!\w)"
)


def maskele_metin(s: str) -> str:
    for d in SIRLAR:
        s = d.sub(MASKE, s)
    return TELEFON.sub(MASKE, EPOSTA.sub(MASKE, s))


def maskele(v: object) -> object:
    if isinstance(v, dict):
        d = cast("dict[str, object]", v)
        return {k: (MASKE if ALAN.search(str(k)) else maskele(x)) for k, x in d.items()}
    if isinstance(v, (list, tuple)):
        return [maskele(x) for x in cast("list[object]", v)]
    if v is None or isinstance(v, (bool, int, float)):
        return v
    return maskele_metin(v if isinstance(v, str) else str(v))
