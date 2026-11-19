"""Kapi uyumu: taban (bastirma sayisi) ve kanonik esik karsilastirmasi.

check_gates.py bunu cagirir. Taban artisi onceki tabanla (dosya ya da git) karsilastirilir;
yerel esikler kanonik esiklerden (scripts/kanonik-esikler.toml; sablonda ortak/esikler.toml)
gevsek olamaz. Her denetim ihlalleri satir listesi olarak dondurur.
"""

import json
import subprocess
import tomllib
from pathlib import Path
from typing import Any, cast

from kapi_ts import Esikler, json_oku

# Kanonik karsilastirma: bu anahtarlarda kucuk deger gevsektir; ikisi rapor rengidir (kapi degil).
ALT_SINIRLAR = frozenset({"kapsama", "mutasyon", "llm_eval"})
RAPOR_ANAHTARLARI = frozenset({"mutasyon_dusuk", "mutasyon_yuksek"})
KANONIK_AD = "kanonik-esikler.toml"
TABAN_DOSYASI = ".kapi-taban.json"
TABAN_REFLERI = ("HEAD", "@{upstream}", "origin/main")
TURLER = ("noqa", "type_ignore", "biome_ignore", "ts_ignore", "complexipy_noqa")


def taban_oku(yol: Path, bulgu: list[str]) -> dict[str, int] | None:
    """.kapi-taban.json: tur -> sayi (eksik tur 0 sayilir); yok ya da gecersizse ihlal."""
    veri = json_oku(yol, yol.name, bulgu)
    if veri is None:
        return None
    sonuc: dict[str, int] = {}
    for tur in TURLER:
        deger = veri.get(tur, 0)
        if not isinstance(deger, int) or isinstance(deger, bool) or deger < 0:
            bulgu.append(f"{yol.name}: {tur} gecersiz ({deger!r})")
        else:
            sonuc[tur] = deger
    return sonuc


def taban_denetle(sayac: dict[str, int], taban: dict[str, int]) -> list[str]:
    """Bir tur tabandan fazlaysa ihlal: yeni bastirma yorumu eklenmis."""
    return [
        f".kapi-taban.json: {tur} bastirma sayisi {sayac[tur]} > taban {taban[tur]}"
        for tur in TURLER
        if tur in taban and sayac[tur] > taban[tur]
    ]


def onceki_denetle(taban: dict[str, int], onceki: dict[str, int], kaynak: str = "") -> list[str]:
    """(g) Onceki tabana gore herhangi bir tur artmissa ihlal (kaynak: git ref'i)."""
    son = f" ({kaynak})" if kaynak else ""
    return [
        f".kapi-taban.json: {tur} tabani {onceki.get(tur, 0)} -> {taban[tur]} artmis{son}"
        for tur in TURLER
        if tur in taban and taban[tur] > onceki.get(tur, 0)
    ]


def git_tabani(repo: Path, ref: str) -> dict[str, int] | None:
    """`git show <ref>:.kapi-taban.json`; git, ref ya da dosya yoksa ya da bozuksa None."""
    try:
        sonuc = subprocess.run(
            ["git", "-C", str(repo), "show", f"{ref}:{TABAN_DOSYASI}"],
            capture_output=True,
            text=True,
            check=False,
        )
        veri = json.loads(sonuc.stdout) if sonuc.returncode == 0 else None
    except (OSError, ValueError):
        return None
    if not isinstance(veri, dict):
        return None
    ham = cast("dict[str, Any]", veri)
    return {t: v for t, v in ham.items() if t in TURLER and isinstance(v, int)}


def git_onceki_denetle(repo: Path, taban: dict[str, int]) -> list[str]:
    """Bayraksiz taban artisi: HEAD, upstream ve origin/main tabanindan artan tur ihlaldir."""
    bulgu: list[str] = []
    for ref in TABAN_REFLERI:
        onceki = git_tabani(repo, ref)
        if onceki is not None:
            bulgu += [b for b in onceki_denetle(taban, onceki, ref) if b not in bulgu]
    return bulgu


def kanonik_yolu() -> list[Path]:
    """Kanonik esik dosyasi adaylari: urunde scripts/ yaninda kopya, sablonda ortak/esikler.toml."""
    dizin = Path(__file__).resolve().parent
    return [dizin / KANONIK_AD, dizin.parent / "esikler.toml"]


def kanonik_oku(yol: Path | None, bulgu: list[str]) -> Esikler | None:
    """Kanonik esikleri okur; dosya yoksa ya da bozuksa ihlal."""
    adaylar = [yol] if yol is not None else kanonik_yolu()
    bulunan = next((a for a in adaylar if a.is_file()), None)
    if bulunan is None:
        bulgu.append(f"{KANONIK_AD}: kanonik esik dosyasi yok (silinmis)")
        return None
    try:
        veri = tomllib.loads(bulunan.read_text(encoding="utf-8"))
    except (tomllib.TOMLDecodeError, OSError, UnicodeDecodeError) as hata:
        bulgu.append(f"{KANONIK_AD}: okunamadi ({hata})")
        return None
    return {k: v for k, v in veri.items() if isinstance(v, int) and not isinstance(v, bool)}


def kanonik_denetle(e: Esikler, kanonik: Esikler) -> list[str]:
    """Yerel esik kanonikten gevsek (ust sinirda buyuk, alt sinirda kucuk) ise ihlal."""
    bulgu: list[str] = []
    for anahtar, deger in kanonik.items():
        yerel = e.get(anahtar)
        if yerel is None or anahtar in RAPOR_ANAHTARLARI:
            continue
        gevsek = yerel < deger if anahtar in ALT_SINIRLAR else yerel > deger
        if gevsek:
            bulgu.append(f".kapi-esikler.toml: {anahtar}={yerel} kanonik degerden ({deger}) gevsek")
    return bulgu
