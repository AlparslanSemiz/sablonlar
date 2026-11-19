"""Kapi uyumu denetimi: urundeki kapi yapilandirmalari esiklerden gevsetilmemis olmali.

Kullanim: python3 scripts/check_gates.py [--repo .] [--esikler .kapi-esikler.toml]
          [--onceki-taban <json>] [--sayim]
Yigin ve seviye .copier-answers.yml'den okunur. Her ihlal bir satirdir; sonda
'KAPI UYUMU KIRMIZI' ve cikis 1. Bastirma yorumlari (tokenize/yorum bazli sayim)
.kapi-taban.json'daki sayiyi asamaz; --onceki-taban ile taban degerleri artamaz.
Bu betik ortak/ altinda tek kaynaktir; urune copier ile gelir, elle duzenlenmez.
"""

import argparse
import json
import os
import re
import sys
import tomllib
from collections.abc import Iterator
from pathlib import Path

from kapi_ek import ek_denetle
from kapi_python import py_yorumlari, python_denetle
from kapi_ts import (
    URUN_DIZINLERI,
    Esikler,
    biome_denetle,
    disla_kaynak,
    json_oku,
    strings,
    ts_denetle,
    uzunluk_denetle,
)

YIGINLAR = ("hono-workers", "vite-react", "python-cli", "astro-site", "ts-kutuphane", "hono-ssr")
SEVIYELER = ("prototip", "urun")
GEREKLI = (
    "dosya_satir",
    "fonksiyon_satir",
    "bilissel_karmasiklik",
    "parametre",
    "ic_ice_blok",
    "kapsama",
    "mutasyon",
    "kopya_min_token",
    "kopya_min_satir",
    "kopya_yuzde",
)
TURLER = ("noqa", "type_ignore", "biome_ignore", "ts_ignore", "complexipy_noqa")
TS_UZANTILARI = frozenset({".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"})
PY_DESENLER = {
    "complexipy_noqa": re.compile(r"\bnoqa\b[^#]*\bcomplexipy\b", re.IGNORECASE),
    "noqa": re.compile(r"\bnoqa\b", re.IGNORECASE),
    "type_ignore": re.compile(r"\b(?:type|pyright|mypy):\s*ignore"),
}
TS_DESENLER = {
    "biome_ignore": re.compile(r"\bbiome-ignore"),
    "ts_ignore": re.compile(r"@ts-(?:ignore|expect-error|nocheck)"),
}
TS_TOKEN = re.compile(
    r"'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\"|`(?:\\.|[^`\\])*`|//[^\n]*|/\*.*?\*/|/"
    r"|[^'\"`/\s]+|\s+|.",
    re.DOTALL,
)
TS_REGEX = re.compile(r"/(?![/*])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n\[])+/[a-z]*")
REGEX_ONCESI = frozenset("(,=:[!&|?{};+-*%<>~^")
REGEX_ANAHTARLARI = frozenset({"return", "typeof", "case", "in", "of", "delete", "void", "throw"})
KIRMIZI = "KAPI UYUMU KIRMIZI"
YESIL = "KAPI UYUMU YESIL"


def regex_baslar(parca: str, onceki: str) -> bool:
    """'/' parcasi bir regex literalinin basi mi (bir onceki anlamli parcaya gore)."""
    if parca != "/":
        return False
    return not onceki or onceki[-1] in REGEX_ONCESI or onceki in REGEX_ANAHTARLARI


def ts_yorumlari(metin: str) -> list[str]:
    """JS/TS kaynaginin yalniz // ve /* */ yorumlarini verir (dizge, sablon, regex sayilmaz)."""
    yorumlar: list[str] = []
    konum, onceki = 0, ""
    while konum < len(metin):
        eslesme = TS_TOKEN.match(metin, konum)
        if eslesme is None:
            break
        parca = eslesme.group(0)
        konum = eslesme.end()
        if parca.startswith(("//", "/*")):
            yorumlar.append(parca)
        elif regex_baslar(parca, onceki):
            regex = TS_REGEX.match(metin, eslesme.start())
            konum = regex.end() if regex else konum
            onceki = ")" if regex else onceki
            continue
        if not parca.isspace():
            onceki = parca
    return yorumlar


def yorum_turleri(yorum: str, desenler: dict[str, re.Pattern[str]]) -> set[str]:
    """Bir yorumun hangi bastirma turlerine girdigini verir (complexipy noqa, noqa'dan ayri)."""
    turler = {tur for tur, desen in desenler.items() if desen.search(yorum)}
    if "complexipy_noqa" in turler:
        turler.discard("noqa")
    return turler


def sayim_dosyalari(repo: Path) -> Iterator[Path]:
    """Sayima giren dosyalar: node_modules, .venv, .git, dist, coverage vb. haric."""
    for kok, dizinler, adlar in os.walk(repo):
        dizinler[:] = sorted(d for d in dizinler if d not in URUN_DIZINLERI)
        for ad in sorted(adlar):
            yield Path(kok) / ad


def dosya_yorumlari(yol: Path) -> tuple[list[str], dict[str, re.Pattern[str]]] | None:
    """Dosyanin yorumlari ve kullanilacak desenler; ilgisiz uzanti icin None."""
    if yol.suffix == ".py":
        return py_yorumlari(yol.read_text(encoding="utf-8", errors="replace")), PY_DESENLER
    if yol.suffix in TS_UZANTILARI:
        return ts_yorumlari(yol.read_text(encoding="utf-8", errors="replace")), TS_DESENLER
    return None


def bastirma_say(repo: Path) -> tuple[dict[str, int], list[str]]:
    """(f) Bastirma yorumlarini tur bazinda sayar; ayristirilamayan dosya ihlaldir."""
    sayac: dict[str, int] = dict.fromkeys(TURLER, 0)
    bulgu: list[str] = []
    for yol in sayim_dosyalari(repo):
        try:
            sonuc = dosya_yorumlari(yol)
        except (ValueError, OSError) as hata:
            bulgu.append(f"{yol.relative_to(repo)}: yorumlar ayristirilamadi ({hata})")
            continue
        if sonuc is None:
            continue
        yorumlar, desenler = sonuc
        for yorum in yorumlar:
            for tur in yorum_turleri(yorum, desenler):
                sayac[tur] += 1
    return sayac, bulgu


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


def onceki_denetle(taban: dict[str, int], onceki: dict[str, int]) -> list[str]:
    """(g) Onceki tabana gore herhangi bir tur artmissa ihlal."""
    return [
        f".kapi-taban.json: {tur} tabani {onceki.get(tur, 0)} -> {taban[tur]} artmis"
        for tur in TURLER
        if tur in taban and taban[tur] > onceki.get(tur, 0)
    ]


def jscpd_denetle(repo: Path, e: Esikler, yigin: str) -> list[str]:
    """(d) .jscpd.json: esikler, deterministik mod, kapsam ve ignore listesi."""
    bulgu: list[str] = []
    ayar = json_oku(repo / ".jscpd.json", ".jscpd.json", bulgu)
    if ayar is None:
        return bulgu
    for ad, anahtar in (
        ("minTokens", "kopya_min_token"),
        ("minLines", "kopya_min_satir"),
        ("threshold", "kopya_yuzde"),
    ):
        deger = ayar.get(ad)
        if not isinstance(deger, int | float) or isinstance(deger, bool):
            bulgu.append(f".jscpd.json: {ad} verilmemis")
        elif deger > e[anahtar]:
            bulgu.append(f".jscpd.json: {ad}={deger} esigi ({e[anahtar]}) asiyor")
    if ayar.get("mode") != "strict":
        bulgu.append(f".jscpd.json: mode strict degil ({ayar.get('mode')!r})")
    if ayar.get("semantic") or "similarity" in ayar:
        bulgu.append(".jscpd.json: deterministik mod disi anahtar (semantic/similarity)")
    if ("python" if yigin == "python-cli" else "typescript") not in strings(ayar.get("format")):
        bulgu.append(f".jscpd.json: format yigina uygun degil: {ayar.get('format')!r}")
    if "src" not in [p.removeprefix("./").rstrip("/") for p in strings(ayar.get("path"))]:
        bulgu.append(".jscpd.json: path src'yi kapsamiyor")
    bulgu += [
        f".jscpd.json: ignore kaynak dislar: {d}" for d in disla_kaynak(strings(ayar.get("ignore")))
    ]
    return bulgu


def esikleri_oku(yol: Path, bulgu: list[str]) -> Esikler | None:
    """Urundeki esik dosyasi (.kapi-esikler.toml): gerekli anahtarlar tamsayi olmali."""
    if not yol.is_file():
        bulgu.append(f"{yol.name}: esik dosyasi yok (silinmis)")
        return None
    try:
        veri = tomllib.loads(yol.read_text(encoding="utf-8"))
    except (tomllib.TOMLDecodeError, OSError, UnicodeDecodeError) as hata:
        bulgu.append(f"{yol.name}: okunamadi ({hata})")
        return None
    eksik = [
        k for k in GEREKLI if not isinstance(veri.get(k), int) or isinstance(veri.get(k), bool)
    ]
    if eksik:
        bulgu.append(f"{yol.name}: eksik ya da tamsayi olmayan anahtarlar: {', '.join(eksik)}")
        return None
    return {k: v for k, v in veri.items() if isinstance(v, int)}


def yigin_oku(repo: Path, bulgu: list[str]) -> tuple[str, str] | None:
    """.copier-answers.yml'den yigin ve seviye."""
    yol = repo / ".copier-answers.yml"
    if not yol.is_file():
        bulgu.append(".copier-answers.yml: dosya yok; yigin ve seviye bilinmiyor")
        return None
    cevap = dict(
        re.findall(r"^(\w+):\s*['\"]?([^'\"\s#]+)", yol.read_text(encoding="utf-8"), re.MULTILINE)
    )
    yigin, seviye = cevap.get("yigin", ""), cevap.get("seviye", "")
    if yigin not in YIGINLAR or seviye not in SEVIYELER:
        bulgu.append(f".copier-answers.yml: yigin/seviye gecersiz ({yigin!r}, {seviye!r})")
        return None
    return yigin, seviye


def yigin_denetle(repo: Path, e: Esikler, yigin: str, seviye: str) -> list[str]:
    """Yigina ozgu denetimler (a-e). astro-site'ta mutasyon yok: stryker denetimi atlanir."""
    if yigin == "python-cli":
        ozgu = python_denetle(repo, e, seviye)
    elif yigin == "astro-site":
        ozgu = biome_denetle(repo, e) + uzunluk_denetle(repo, e)
    else:
        ozgu = ts_denetle(repo, e, seviye)
    return ozgu + jscpd_denetle(repo, e, yigin)


def calistir(repo: Path, esikler: Path | None, onceki: Path | None) -> list[str]:
    """Butun denetimleri kosar; ihlal satirlarini verir (bos = uyumlu)."""
    bulgu: list[str] = []
    e = esikleri_oku(esikler or repo / ".kapi-esikler.toml", bulgu)
    kimlik = yigin_oku(repo, bulgu)
    if e is not None and kimlik is not None:
        bulgu += yigin_denetle(repo, e, *kimlik)
        bulgu += ek_denetle(repo, e, *kimlik)
    sayac, sayim_bulgu = bastirma_say(repo)
    bulgu += sayim_bulgu
    taban = taban_oku(repo / ".kapi-taban.json", bulgu)
    if taban is not None:
        bulgu += taban_denetle(sayac, taban)
    if taban is not None and onceki is not None:
        onceki_taban = taban_oku(onceki, bulgu)
        bulgu += onceki_denetle(taban, onceki_taban or {})
    return bulgu


def main(argv: list[str] | None = None) -> int:
    """Komut satiri girisi: 0 uyumlu, 1 ihlal var."""
    ap = argparse.ArgumentParser(description="Kapi uyumu denetimi")
    ap.add_argument("--repo", type=Path, default=Path())
    ap.add_argument("--esikler", type=Path, default=None)
    ap.add_argument("--onceki-taban", type=Path, default=None)
    ap.add_argument(
        "--sayim", action="store_true", help="bastirma sayilarini JSON basar (taban uretmek icin)"
    )
    args = ap.parse_args(argv)
    if args.sayim:
        sys.stdout.write(json.dumps(bastirma_say(args.repo)[0], indent=2) + "\n")
        return 0
    bulgu = calistir(args.repo, args.esikler, args.onceki_taban)
    sys.stdout.write("".join(f"{b}\n" for b in bulgu) + (KIRMIZI if bulgu else YESIL) + "\n")
    return 1 if bulgu else 0


if __name__ == "__main__":
    sys.exit(main())
