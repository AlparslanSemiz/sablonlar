"""Sablon sapmasi: sablonun sahibi oldugu dosya bu oyunda degismis mi (stdlib).

Beklenen ozetler .sablon-ozet.toml'dadir; onu yalniz copier yazar. Duzeltme sablonda yapilir ve
`copier update` ile gelir. Bilerek ayrilan dosya oyun.toml [sapma]'ya gerekcesiyle yazilir:

    [sapma]
    "src/kabuk/kabuk.gd" = "neden sablonda degil de burada degisti"
"""

from __future__ import annotations

import hashlib
import tomllib
from pathlib import Path

from . import ayar

OZET = ".sablon-ozet.toml"
KAPALI = ("src/kabuk", "src/his")  # sablonda olmayan betik de sapmadir
EN_AZ_GEREKCE = 10  # harf


def ozet(yol: Path) -> str:
    """Satir sonu git ayarina gore degisir, sapma sayilmaz."""
    return hashlib.sha256(yol.read_bytes().replace(b"\r\n", b"\n")).hexdigest()


def ayrilanlar(kok: Path, beklenen: dict[str, str]) -> dict[str, str]:
    """{yol: ne olmus}"""
    sonuc = {}
    for yol, deger in beklenen.items():
        dosya = kok / yol
        if not dosya.is_file():
            sonuc[yol] = "silinmis"
        elif ozet(dosya) != deger:
            sonuc[yol] = "elle degismis"
    betikler = (y for dizin in KAPALI for y in (kok / dizin).rglob("*.gd"))
    fazla = {y.relative_to(kok).as_posix() for y in betikler} - set(beklenen)
    return dict(sorted((sonuc | dict.fromkeys(fazla, "sablonda yok")).items()))


def denetle(kok: Path) -> list[str]:
    if not (kok / OZET).is_file():
        return [f"{OZET} yok: sablon dosyalari denetlenemiyor (`copier update` getirir)"]
    beklenen = tomllib.loads((kok / OZET).read_text(encoding="utf-8"))["dosya"]
    try:
        izinler = tomllib.loads((kok / ayar.DOSYA).read_text(encoding="utf-8")).get("sapma", {})
    except (OSError, tomllib.TOMLDecodeError):
        izinler = {}  # bozuk dosyayi ayar.denetle soyluyor
    ayrilan = ayrilanlar(kok, beklenen)
    hatalar = [
        f"{yol}: sablonun dosyasi, {ne}; sablonda duzelt ya da {ayar.DOSYA} [sapma]'ya nedenini yaz"
        for yol, ne in ayrilan.items()
        if yol not in izinler
    ]
    for yol, neden in izinler.items():
        if yol not in ayrilan:
            hatalar.append(f"{ayar.DOSYA}: [sapma] {yol} sablondan ayri degil; satiri sil")
        elif not isinstance(neden, str) or len(neden.strip()) < EN_AZ_GEREKCE:
            hatalar.append(f"{ayar.DOSYA}: [sapma] {yol} gerekcesiz (en az {EN_AZ_GEREKCE} harf)")
    return hatalar
