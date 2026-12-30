"""GDScript olcum kapisi: fonksiyon uzunlugu, ic ice blok, karmasiklik (gdlint'te olmayanlar).

Esikler yalniz .kapi-esikler.toml'dan okunur (ortak/esikler.toml kopyasi; tek kaynak).
Uzunluk ve derinlik girinti tabanlidir; karmasiklik `gdradon cc` (gdtoolkit) ciktisindan okunur.
Testler (tests/) ve eklentiler (addons/) taranmaz. Hic dosya taranmazsa kapi kirmizidir.
Kullanim: python gd_olcum.py [--kok src]
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tomllib
from dataclasses import dataclass
from pathlib import Path

BLOK = re.compile(r"^(if|elif|else|for|while|match)\b.*:\s*(#.*)?$")
FUNC = re.compile(r"^(static\s+)?func\s+(\w+)")
RADON = re.compile(r"^\s*F \d+:\d+ (\S+) - [A-F] \((\d+)\)")


@dataclass(frozen=True)
class Esikler:
    fonksiyon: int
    ic_ice: int
    karmasiklik: int


def esikleri_oku(yol: Path = Path(".kapi-esikler.toml")) -> Esikler:
    veri = tomllib.loads(yol.read_text(encoding="utf-8"))
    return Esikler(
        int(veri["fonksiyon_satir"]), int(veri["ic_ice_blok"]), int(veri["bilissel_karmasiklik"])
    )


def girinti(satir: str) -> int:
    return len(satir) - len(satir.lstrip("\t "))


def fonksiyonlar(metin: str) -> list[tuple[str, int, list[str]]]:
    """(ad, baslangic satiri, govde satirlari) listesi; govde son bos olmayan satirda biter."""
    satirlar = metin.splitlines()
    sonuc: list[tuple[str, int, list[str]]] = []
    for i, satir in enumerate(satirlar):
        m = FUNC.match(satir.strip())
        if not m:
            continue
        taban, govde = girinti(satir), []
        for sonraki in satirlar[i + 1 :]:
            if sonraki.strip() and girinti(sonraki) <= taban:
                break
            govde.append(sonraki)
        while govde and not govde[-1].strip():
            govde.pop()
        sonuc.append((m.group(2), i + 1, govde))
    return sonuc


def derinlik(govde: list[str]) -> int:
    """Bir deyimi saran en cok blok (if/elif/else/for/while/match) sayisi."""
    yigin: list[int] = []
    en_cok = 0
    for satir in govde:
        icerik = satir.strip()
        if not icerik or icerik.startswith("#"):
            continue
        g = girinti(satir)
        while yigin and yigin[-1] >= g:
            yigin.pop()
        en_cok = max(en_cok, len(yigin))
        if BLOK.match(icerik):
            yigin.append(g)
    return en_cok


def dosya_olc(yol: Path, esik: Esikler) -> list[str]:
    hatalar: list[str] = []
    for ad, satir_no, govde in fonksiyonlar(yol.read_text(encoding="utf-8")):
        uzunluk = len(govde) + 1
        if uzunluk > esik.fonksiyon:
            hatalar.append(f"{yol}:{satir_no}: {ad}() {uzunluk} satir > {esik.fonksiyon}")
        d = derinlik(govde)
        if d > esik.ic_ice:
            hatalar.append(f"{yol}:{satir_no}: {ad}() ic ice blok {d} > {esik.ic_ice}")
    return hatalar


def karmasiklik(dosyalar: list[Path], esik: int) -> list[str]:
    arac = shutil.which("gdradon")
    if arac is None:
        return ["gdradon bulunamadi (gdtoolkit)"]
    cikti = subprocess.run(
        [arac, "cc", *map(str, dosyalar)], capture_output=True, encoding="utf-8", check=False
    )
    hatalar = (
        [f"gdradon cikis kodu {cikti.returncode}: {cikti.stderr.strip()}"]
        if cikti.returncode
        else []
    )
    dosya = ""
    for satir in cikti.stdout.splitlines():
        m = RADON.match(satir)
        if not m:
            dosya = satir.strip() or dosya
        elif int(m.group(2)) > esik:
            hatalar.append(f"{dosya}: {m.group(1)}() dongusel karmasiklik {m.group(2)} > {esik}")
    return hatalar


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--kok", action="append", default=None)
    a = p.parse_args(argv)
    esik = esikleri_oku()
    dosyalar = sorted(f for k in (a.kok or ["src"]) for f in Path(k).rglob("*.gd"))
    if not dosyalar:
        print("OLCUM KAPISI KIRMIZI: taranan .gd dosyasi 0", file=sys.stderr)
        return 1
    hatalar = [h for f in dosyalar for h in dosya_olc(f, esik)] + karmasiklik(
        dosyalar, esik.karmasiklik
    )
    for h in hatalar:
        print(f"OLCUM KAPISI KIRMIZI: {h}", file=sys.stderr)
    print(f"olcum: {len(dosyalar)} dosya, {len(hatalar)} ihlal")
    return 1 if hatalar else 0


if __name__ == "__main__":
    sys.exit(main())
