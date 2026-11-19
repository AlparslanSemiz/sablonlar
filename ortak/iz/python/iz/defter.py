"""Karar defteri: append-only JSONL, her kayıt öncekinin sha256'sını taşır."""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

SIFIR = "0" * 64
ALANLAR = ("sira", "onceki", "tur", "ozne", "karar", "gerekce", "kim", "anahtar", "zaman")


class DefterHatasi(Exception):
    pass


def kanonik(kayit: dict) -> str:
    return json.dumps(kayit, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def ozet(kayit: dict) -> str:
    govde = {k: v for k, v in kayit.items() if k != "hash"}
    return hashlib.sha256(kanonik(govde).encode("utf-8")).hexdigest()


def oku(yol) -> list[str]:
    p = Path(yol)
    return [s for s in p.read_text(encoding="utf-8").split("\n") if s != ""] if p.exists() else []


def ekle(yol, tur, ozne, karar, gerekce, kim, anahtar, zaman: str | None = None) -> dict:
    satirlar = oku(yol)
    onceki = SIFIR
    for s in satirlar:
        k = json.loads(s)
        if k.get("anahtar") == anahtar:
            raise DefterHatasi(f"anahtar zaten var: {anahtar}")
        onceki = k["hash"]
    zaman = zaman or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    kayit = dict(sira=len(satirlar) + 1, onceki=onceki, tur=tur, ozne=ozne, karar=karar,
                 gerekce=gerekce, kim=kim, anahtar=anahtar, zaman=zaman)
    kayit["hash"] = ozet(kayit)
    p = Path(yol)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("a", encoding="utf-8") as f:
        f.write(kanonik(kayit) + "\n")
    return kayit


def dogrula(yol) -> list[str]:
    """Hata listesi döner (ilk bozuk satırda durur); boşsa zincir sağlam."""
    onceki, gorulen = SIFIR, set()
    for n, s in enumerate(oku(yol), 1):
        try:
            k = json.loads(s)
            if not isinstance(k, dict):
                raise ValueError("nesne değil")
        except ValueError:
            return [f"satır {n}: JSON değil"]
        eksik = [a for a in (*ALANLAR, "hash") if a not in k]
        if eksik:
            return [f"satır {n}: eksik alan {','.join(eksik)}"]
        if k["sira"] != n:
            return [f"satır {n}: sıra {k['sira']} beklenen {n}"]
        if k["onceki"] != onceki:
            return [f"satır {n}: önceki özet uyuşmuyor"]
        if k["hash"] != ozet(k):
            return [f"satır {n}: özet uyuşmuyor"]
        if k["anahtar"] in gorulen:
            return [f"satır {n}: anahtar tekrarı {k['anahtar']}"]
        gorulen.add(k["anahtar"])
        onceki = k["hash"]
    return []
