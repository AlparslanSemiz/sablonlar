#!/usr/bin/env python3
"""Her yığın için ortak kapı kırma eklentisi: çakışma kalıntısı (scripts/kapi_ek.py; check_gates ve lefthook).

  ortak.kalinti.py liste [<ürün>]            -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  ortak.kalinti.py uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Çakışma işaretleri bu dosyada satır başında yazılmaz: isaret() ile üretilir. Senaryolar: sol işaret,
sağ işaret, ortadaki 7 '=' satırı, .rej, .orig, kapı betiği doğrudan ve lefthook pre-commit (yalnız
node_modules/.bin/lefthook olan ürünlerde; python-cli'da lefthook sistem kurulumudur).
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

LISTE = r"""kalinti-sol-isaret|python3 scripts/check_gates.py|isareti '<{7}'
kalinti-sag-isaret|python3 scripts/check_gates.py|isareti '>{7}'
kalinti-orta-cizgi|python3 scripts/check_gates.py|isareti '={7}'
kalinti-rej|python3 scripts/check_gates.py|\.rej dosyasi
kalinti-orig|python3 scripts/check_gates.py|\.orig dosyasi
kalinti-cli|python3 scripts/kapi_ek.py kalinti|CAKISMA KALINTISI
"""

LEFTHOOK = (
    "kalinti-lefthook|npx --no-install lefthook run pre-commit --command kalinti --file kir-kalinti.txt "
    "--no-auto-install --force|CAKISMA KALINTISI\n"
)


def isaret(karakter: str, ek: str) -> str:
    """7 karakterlik işaret ve ardından ek (boş ya da " dal"), satır sonlu."""
    return karakter * 7 + ek + "\n"


def yaz(yol: Path, metin: str) -> None:
    with yol.open("w", encoding="utf-8", newline="") as f:
        f.write(metin)


def uygula(ad: str, kok: str) -> int:
    urun = Path(kok)
    dosya = urun / "kir-kalinti.txt"
    if not urun.is_dir():
        sys.stderr.write(f"ürün dizini yok: {kok}\n")
        return 1
    if ad == "kalinti-sol-isaret":
        yaz(dosya, "a\n" + isaret("<", " HEAD") + "b\n")
    elif ad == "kalinti-sag-isaret":
        yaz(dosya, "a\n" + isaret(">", " dal") + "b\n")
    elif ad == "kalinti-orta-cizgi":
        yaz(dosya, "a\n" + isaret("=", "") + "b\n")
    elif ad == "kalinti-rej":
        yaz(urun / "yama.rej", "yama artigi\n")
    elif ad == "kalinti-orig":
        yaz(urun / "yama.orig", "eski surum\n")
    elif ad in ("kalinti-cli", "kalinti-lefthook"):
        yaz(dosya, isaret("<", " HEAD") + "x\n" + isaret("=", "") + "y\n" + isaret(">", " dal"))
    else:
        sys.stderr.write(f"bilinmeyen kapı: {ad}\n")
        return 2
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        urun = argv[1] if len(argv) > 1 else ""
        sys.stdout.write(LISTE)
        if urun and os.access(Path(urun) / "node_modules/.bin/lefthook", os.X_OK):
            sys.stdout.write(LEFTHOOK)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        try:
            return uygula(argv[1], argv[2])
        except OSError as hata:
            sys.stderr.write(f"HATA: {hata}\n")
            return 1
    sys.stderr.write("kullanım: ortak.kalinti.py liste [<ürün>] | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
