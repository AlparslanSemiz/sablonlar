"""Karar defteri: append-only JSONL, her kayıt öncekinin sha256'sını taşır."""
from __future__ import annotations

import fcntl
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, cast

Yol = str | os.PathLike[str]
SIFIR = "0" * 64
ALANLAR = ("sira", "onceki", "tur", "ozne", "karar", "gerekce", "kim", "anahtar", "zaman")


class DefterHatasi(Exception):
    pass


def kanonik(kayit: dict[str, Any]) -> str:
    return json.dumps(kayit, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def ozet(kayit: dict[str, Any]) -> str:
    govde = {k: v for k, v in kayit.items() if k != "hash"}
    return hashlib.sha256(kanonik(govde).encode("utf-8")).hexdigest()


def oku(yol: Yol) -> list[str]:
    p = Path(yol)
    return [s for s in p.read_text(encoding="utf-8").split("\n") if s != ""] if p.exists() else []


def capa_yolu(yol: Yol) -> Path:
    return Path(yol).with_suffix(".son")


def capa_yaz(yol: Yol, hash_: str) -> None:
    """Son kaydın hash'i ayrı dosyada: kuyruk kesmeyi dogrula() yakalar."""
    c = capa_yolu(yol)
    gecici = c.with_name(c.name + ".tmp")
    gecici.write_text(hash_ + "\n", encoding="utf-8")
    os.replace(gecici, c)


def ekle(yol: Yol, tur: str, ozne: str, karar: str, gerekce: str, kim: str, anahtar: str,
         zaman: str | None = None) -> dict[str, Any]:
    """Kilit altında okuyup ekler: süreçler arası okuma+yazma tek parça (flock)."""
    p = Path(yol)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("a+", encoding="utf-8") as f:
        fcntl.flock(f.fileno(), fcntl.LOCK_EX)
        try:
            hatalar = dogrula(p)
            if hatalar:
                raise DefterHatasi(f"defter bozuk, ekleme reddedildi: {hatalar[0]}")
            f.seek(0)
            satirlar = [s for s in f.read().split("\n") if s != ""]
            onceki = SIFIR
            for s in satirlar:
                k = json.loads(s)
                if k.get("anahtar") == anahtar:
                    raise DefterHatasi(f"anahtar zaten var: {anahtar}")
                onceki = k["hash"]
            zaman = zaman or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            kayit: dict[str, Any] = dict(sira=len(satirlar) + 1, onceki=onceki, tur=tur, ozne=ozne,
                                         karar=karar, gerekce=gerekce, kim=kim, anahtar=anahtar, zaman=zaman)
            kayit["hash"] = ozet(kayit)
            f.seek(0, os.SEEK_END)
            f.write(kanonik(kayit) + "\n")
            f.flush()
            os.fsync(f.fileno())
            capa_yaz(p, kayit["hash"])
        finally:
            fcntl.flock(f.fileno(), fcntl.LOCK_UN)
    return kayit


def dogrula(yol: Yol) -> list[str]:
    """Hata listesi döner (ilk bozuk satırda durur); boşsa zincir sağlam."""
    onceki, gorulen, gorulen_hash = SIFIR, set[str](), set[str]()
    for n, s in enumerate(oku(yol), 1):
        try:
            j: object = json.loads(s)
            if not isinstance(j, dict):
                raise ValueError("nesne değil")
            k = cast("dict[str, Any]", j)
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
        gorulen.add(str(k["anahtar"]))
        onceki = str(k["hash"])
        gorulen_hash.add(onceki)
    c = capa_yolu(yol)
    if c.exists():
        son = c.read_text(encoding="utf-8").strip()
        # Çapa zincirde olmalı (yazım çökmesinde defter çapadan en çok bir kayıt ileride olabilir).
        if son not in gorulen_hash:
            return [f"çapa uyuşmuyor: son kayıt {son[:12]} defterde yok (kuyruk kesilmiş olabilir)"]
    return []
