"""Maskeleme: gizli alan adları ve e-posta/telefon değerleri -> ***."""
from __future__ import annotations

import re
from typing import cast

MASKE = "***"
ALAN = re.compile(r"(token|secret|password|passwd|sifre|şifre|parola|api[_-]?key|private[_-]?key|anahtar)", re.I)
EPOSTA = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
TELEFON = re.compile(r"\+?\d[\d\s\-()]{7,}\d")


def maskele_metin(s: str) -> str:
    return TELEFON.sub(MASKE, EPOSTA.sub(MASKE, s))


def maskele(v: object) -> object:
    if isinstance(v, dict):
        d = cast("dict[str, object]", v)
        return {k: (MASKE if ALAN.search(k) else maskele(x)) for k, x in d.items()}
    if isinstance(v, list):
        return [maskele(x) for x in cast("list[object]", v)]
    if isinstance(v, str):
        return maskele_metin(v)
    return v
