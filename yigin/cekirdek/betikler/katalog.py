"""Adim katalogu: `kayit/adimlar.toml` okuma, dogrulama ve `adim <ad>` gosterimi (stdlib).

Kullanim: python betikler/katalog.py [katalog | adim <ad>]
Dogrulama: 8 alan dolu, ad tekil, bagimlilar tanimli, dongu yok, test ve belge dosyasi var.
Cikis: 0 tamam, 1 katalog hatali, 2 kullanim.
"""

import ast
import json
import sys
import tomllib
from collections.abc import Sequence
from pathlib import Path
from typing import Any

KOK = Path(__file__).resolve().parent.parent
KATALOG = "kayit/adimlar.toml"
ALANLAR = ("ad", "amac", "girdi", "cikti", "bagimli", "test", "belge", "kalite_olcusu")
METIN_ALANLARI = ("ad", "amac", "girdi", "cikti", "test", "belge", "kalite_olcusu")
Adim = dict[str, Any]  # dogrulanmamis TOML: alan tiplerini `dogrula` denetler
DURUM_GEZILIYOR, DURUM_BITTI = 1, 2
ARGUMANLI = 2  # `adim <ad>`


class KatalogError(ValueError):
    """Katalog okunamadi (dosya yok ya da TOML bozuk)."""


def yukle(kok: Path = KOK) -> list[Adim]:
    try:
        with (kok / KATALOG).open("rb") as f:
            return list(tomllib.load(f).get("adim", []))
    except tomllib.TOMLDecodeError as hata:  # mesajda satir ve sutun var
        msg = f"{KATALOG}: TOML bozuk: {hata}"
        raise KatalogError(msg) from hata
    except OSError as hata:
        msg = f"{KATALOG}: okunamadi: {hata}"
        raise KatalogError(msg) from hata


def _alan_hatalari(adim: Adim) -> list[str]:
    ad = adim.get("ad", "?")
    hatalar = [
        f"{ad}: alan eksik ya da bos: {a}"
        for a in METIN_ALANLARI
        if not str(adim.get(a, "")).strip()
    ]
    if not isinstance(adim.get("bagimli"), list):
        hatalar.append(f"{ad}: bagimli liste olmali (bos olabilir)")
    return hatalar


def test_islevleri(yol: Path) -> set[str] | None:
    """Dosyadaki tum islev ve metot adlari (ast; yorum ve metin sayilmaz); okunamazsa None."""
    try:
        agac = ast.parse(yol.read_text(encoding="utf-8"))
    except (SyntaxError, UnicodeDecodeError):
        return None
    return {n.name for n in ast.walk(agac) if isinstance(n, ast.FunctionDef | ast.AsyncFunctionDef)}


def _test_hatalari(ad: object, test: str, kok: Path) -> list[str]:
    yol, _, islev = test.partition("::")
    ad_uygun = Path(yol).name.startswith("test_") and yol.endswith(".py")
    if not ad_uygun or not (kok / yol).resolve().is_relative_to((kok / "testler").resolve()):
        return [f"{ad}: test testler/ altinda test_*.py olmali: {yol}"]
    if not (kok / yol).is_file():
        return [f"{ad}: test dosyasi yok: {yol}"]
    islevler = test_islevleri(kok / yol)
    if islevler is None:
        return [f"{ad}: test dosyasi ayristirilamadi: {yol}"]
    return _islev_hatalari(ad, yol, islev, islevler)


def _islev_hatalari(ad: object, yol: str, islev: str, islevler: set[str]) -> list[str]:
    if not islev:
        ok = any(i.startswith("test") for i in islevler)
        return [] if ok else [f"{ad}: test dosyasinda test islevi yok: {yol}"]
    if not islev.startswith("test"):
        return [f"{ad}: test islevi test ile baslamali: {yol}::{islev}"]
    return [] if islev in islevler else [f"{ad}: test islevi yok: {yol}::{islev}"]


def _dosya_hatalari(adim: Adim, kok: Path) -> list[str]:
    ad = adim.get("ad", "?")
    test = str(adim.get("test", ""))
    hatalar = _test_hatalari(ad, test, kok) if test.strip() else []
    belge = str(adim.get("belge", ""))
    if belge and not (kok / belge).exists():
        hatalar.append(f"{ad}: belge yok: {belge}")
    return hatalar


def dongu_hatalari(adimlar: Sequence[Adim]) -> list[str]:
    """Bagimlilik grafigindeki dongu ve tanimsiz bagimlilar (DFS)."""
    bag = {str(a.get("ad")): [str(b) for b in a.get("bagimli") or []] for a in adimlar}
    hatalar = [f"{a}: tanimsiz bagimli: {b}" for a, bs in bag.items() for b in bs if b not in bag]
    durum: dict[str, int] = {}

    def gez(ad: str, yol: list[str]) -> None:
        if durum.get(ad) == DURUM_BITTI or ad not in bag:
            return
        if durum.get(ad) == DURUM_GEZILIYOR:
            hatalar.append("bagimlilik dongusu: " + " -> ".join([*yol[yol.index(ad) :], ad]))
            return
        durum[ad] = DURUM_GEZILIYOR
        for b in bag[ad]:
            gez(b, [*yol, ad])
        durum[ad] = DURUM_BITTI

    for ad in bag:
        gez(ad, [])
    return hatalar


def dogrula(adimlar: Sequence[Adim], kok: Path = KOK) -> list[str]:
    """Katalog hatalari (bos liste = gecerli)."""
    if not adimlar:
        return ["katalog bos: en az bir adim (selam) olmali"]
    adlar = [str(a.get("ad", "")) for a in adimlar]
    hatalar = [f"ad tekil degil: {ad}" for ad in sorted(set(adlar)) if adlar.count(ad) > 1]
    for adim in adimlar:
        hatalar += _alan_hatalari(adim) + _dosya_hatalari(adim, kok)
    return hatalar + dongu_hatalari(adimlar)


def son_kayitlar(ad: str, iz_kok: Path, sayi: int = 3) -> list[dict[str, object]]:
    """`.iz/kosular/*.jsonl` icinde bu adima ait (ad ya da nitelikler.adim) son kayitlar."""
    kayitlar: list[dict[str, object]] = []
    for dosya in sorted((iz_kok / "kosular").glob("*.jsonl")):
        for satir in dosya.read_text(encoding="utf-8").split("\n"):
            k = json.loads(satir) if satir.strip() else {}
            if ad in (k.get("ad"), (k.get("nitelikler") or {}).get("adim")):
                kayitlar.append(k)
    return sorted(kayitlar, key=lambda k: str(k.get("baslangic")))[-sayi:]


def adim_metni(ad: str, kok: Path = KOK) -> str | None:
    """Katalog satiri ve son iz kayitlari; adim yoksa None."""
    bulunan = next((a for a in yukle(kok) if a.get("ad") == ad), None)
    if bulunan is None:
        return None
    satirlar = [f"{alan}: {bulunan.get(alan)}" for alan in ALANLAR]
    kayitlar = son_kayitlar(ad, kok / ".iz")
    satirlar.append("son iz kayitlari:" + ("" if kayitlar else " yok"))
    satirlar += [f"  {k['baslangic']} {k['sonuc']} {k['sure_ms']} ms" for k in kayitlar]
    return "\n".join(satirlar)


def main(argv: Sequence[str] | None = None, kok: Path = KOK) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv[:1] == ["adim"] and len(argv) == ARGUMANLI:
        try:
            metin = adim_metni(argv[1], kok)
        except KatalogError as hata:
            sys.stderr.write(f"HATA: {hata}\n")
            return 1
        if metin is None:
            sys.stderr.write(f"HATA: katalogda adim yok: {argv[1]}\n")
            return 1
        sys.stdout.write(metin + "\n")
        return 0
    if argv not in ([], ["katalog"]):
        sys.stderr.write("kullanim: katalog.py [katalog | adim <ad>]\n")
        return 2
    try:
        hatalar = dogrula(yukle(kok), kok)
    except KatalogError as hata:
        hatalar = [str(hata)]
    for h in hatalar:
        sys.stderr.write(f"HATA: {h}\n")
    return 1 if hatalar else 0


if __name__ == "__main__":
    sys.exit(main())
