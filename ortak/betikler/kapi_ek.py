"""Kapi uyumu (ek denetimler): cakisma kalintisi; boyut denetimi sonraki pakette buraya eklenir.

check_gates.py bunu cagirir; komut satirindan da kosar:
  python3 scripts/kapi_ek.py kalinti [dosya...]   (dosya yoksa butun depo; lefthook: staged)
Cakisma kalintisi: satir basinda tam 7 karakterlik esitlik cizgisi ya da ardindan bosluk/satir
sonu gelen 7 karakterlik kucuktur/buyuktur isaretleri ile *.rej ve *.orig dosyalari. Dislama yalniz
URUN_DIZINLERI'dir (ad bazli dislama yok); Markdown setext alt cizgisi (farkli uzunluk), satir ici
gecis ve jinja dosyalari temiz sayilir. Isaretler bu kaynakta satir basinda yazilmaz.
Bu betik ortak/ altinda tek kaynaktir; urune copier ile gelir, elle duzenlenmez.
"""

import os
import re
import sys
from collections.abc import Iterable, Iterator
from pathlib import Path

from kapi_ts import URUN_DIZINLERI, Esikler

MESAJ = "CAKISMA KALINTISI"
KALINTI_UZANTILARI = (".rej", ".orig")
ISARET = re.compile(r"^(?:<{7}|>{7})(?=\s|$)")
ORTA = re.compile(r"^={7}$")


def kalinti_dosyalari(repo: Path) -> Iterator[Path]:
    """Taranacak dosyalar: URUN_DIZINLERI (.git, node_modules vb.) haric, butun agac."""
    for kok, dizinler, adlar in os.walk(repo):
        dizinler[:] = sorted(d for d in dizinler if d not in URUN_DIZINLERI)
        for ad in sorted(adlar):
            yield Path(kok) / ad


def dosya_bulgulari(yol: Path, goster: str) -> list[str]:
    """Bir dosyadaki kalinti bulgulari: .rej/.orig adi ve satir basi isaretleri (ikili atlanir)."""
    bulgu: list[str] = []
    if yol.name.endswith(KALINTI_UZANTILARI):
        bulgu.append(f"{goster}: {yol.suffix} dosyasi (yama/birlestirme artigi)")
    try:
        ham = yol.read_bytes()
    except OSError as hata:
        return [*bulgu, f"{goster}: okunamadi ({hata})"]
    if b"\0" in ham[:8192]:
        return bulgu
    for no, satir in enumerate(ham.decode("utf-8", errors="replace").splitlines(), start=1):
        if ISARET.match(satir) or ORTA.match(satir):
            bulgu.append(f"{goster}:{no}: cakisma isareti {satir[:7]!r}")
    return bulgu


def dislanmis(yol: Path, repo: Path) -> bool:
    """Depo icinde URUN_DIZINLERI'nden birinin altindaki yol taranmaz."""
    try:
        parcalar = yol.resolve().relative_to(repo.resolve()).parts[:-1]
    except ValueError:
        return False
    return any(p in URUN_DIZINLERI for p in parcalar)


def kalinti_denetle(repo: Path, dosyalar: Iterable[Path] | None = None) -> list[str]:
    """Cakisma kalintisi bulgulari (bos = temiz); dosyalar verilmezse butun depo taranir."""
    if dosyalar is None:
        adaylar = kalinti_dosyalari(repo)
    else:
        adaylar = (p for p in dosyalar if p.is_file() and not dislanmis(p, repo))
    bulgu: list[str] = []
    for yol in adaylar:
        try:
            goster = str(yol.relative_to(repo))
        except ValueError:
            goster = str(yol)
        bulgu += dosya_bulgulari(yol, goster)
    return bulgu


def ek_denetle(repo: Path, e: Esikler, yigin: str, seviye: str) -> list[str]:
    """Ek denetimler (check_gates cagirir). e/yigin/seviye boyut denetimi icin ayrildi."""
    del e, yigin, seviye
    return kalinti_denetle(repo)


def main(argv: list[str] | None = None) -> int:
    """Komut satiri: 'kalinti [dosya...]'; bulguda cikis 1 ve 'CAKISMA KALINTISI'."""
    arg = sys.argv[1:] if argv is None else argv
    if not arg or arg[0] != "kalinti":
        sys.stderr.write("kullanim: kapi_ek.py kalinti [dosya...]\n")
        return 2
    dosyalar = [Path(d) for d in arg[1:]] if len(arg) > 1 else None
    bulgu = kalinti_denetle(Path.cwd(), dosyalar)
    sys.stdout.write("".join(f"{b}\n" for b in bulgu) + (MESAJ + "\n" if bulgu else ""))
    return 1 if bulgu else 0


if __name__ == "__main__":
    sys.exit(main())
