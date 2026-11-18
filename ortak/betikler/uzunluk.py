"""Uzunluk kapisi: fonksiyon (def'ten son satira, dekorator haric) ve dosya satir siniri.

Python 3.12, yalniz stdlib. Testler (tests/, test_*.py, *_test.py, conftest.py) taranmaz.
Hic dosya taranmazsa kapi kirmizidir (sessiz yesil yok).
Kullanim: python scripts/uzunluk.py --kok src --kok scripts --fonksiyon 50 --dosya 300
"""

import argparse
import ast
import sys
from collections.abc import Iterator, Sequence
from pathlib import Path

ATLANAN_DIZINLER = frozenset({".venv", "node_modules", "dist", "__pycache__", ".git", "build"})
TEST_DIZINLERI = frozenset({"tests", "test"})


def deneme_dosyasi_mi(yol: Path) -> bool:
    """Test dizini ya da test dosyasi adi mi (taranmaz)."""
    if TEST_DIZINLERI & set(yol.parts[:-1]):
        return True
    return yol.name == "conftest.py" or yol.name.startswith("test_") or yol.stem.endswith("_test")


def atlanan_yol_mu(yol: Path) -> bool:
    return bool(ATLANAN_DIZINLER & set(yol.parts))


def dosyalari_bul(kokler: Sequence[Path]) -> list[Path]:
    """Kok dizinlerdeki test olmayan .py dosyalari (kok bir dosya olabilir), sirali ve tekil."""
    bulunan: set[Path] = set()
    for kok in kokler:
        adaylar = [kok] if kok.is_file() else sorted(kok.rglob("*.py"))
        for aday in adaylar:
            if not atlanan_yol_mu(aday) and not deneme_dosyasi_mi(aday):
                bulunan.add(aday)
    return sorted(bulunan)


def fonksiyonlar(agac: ast.AST) -> Iterator[ast.FunctionDef | ast.AsyncFunctionDef]:
    for dugum in ast.walk(agac):
        if isinstance(dugum, ast.FunctionDef | ast.AsyncFunctionDef):
            yield dugum


def fonksiyon_satiri(dugum: ast.FunctionDef | ast.AsyncFunctionDef) -> int:
    """`def` satirindan son satira kadar satir sayisi; dekorator satirlari sayilmaz."""
    son = dugum.end_lineno if dugum.end_lineno is not None else dugum.lineno
    return son - dugum.lineno + 1


def dosya_ihlalleri(yol: Path, fonksiyon_siniri: int, dosya_siniri: int) -> list[str]:
    """Tek dosyanin ihlalleri; bos liste = yesil."""
    try:
        metin = yol.read_text(encoding="utf-8")
        agac = ast.parse(metin, filename=str(yol))
    except (OSError, UnicodeDecodeError, SyntaxError) as hata:
        return [f"{yol}: okunamadi ya da ayristirilamadi ({hata})"]
    ihlaller: list[str] = []
    satir_sayisi = len(metin.splitlines())
    if satir_sayisi > dosya_siniri:
        ihlaller.append(f"{yol}: dosya {satir_sayisi} satir (sinir {dosya_siniri})")
    for dugum in fonksiyonlar(agac):
        uzunluk = fonksiyon_satiri(dugum)
        if uzunluk > fonksiyon_siniri:
            ihlaller.append(
                f"{yol}:{dugum.lineno}: {dugum.name}() {uzunluk} satir (sinir {fonksiyon_siniri})"
            )
    return ihlaller


def denetle(
    kokler: Sequence[Path], fonksiyon_siniri: int, dosya_siniri: int
) -> tuple[int, list[str]]:
    """(taranan dosya sayisi, ihlaller). Hic dosya taranmazsa ihlal olarak bildirilir."""
    dosyalar = dosyalari_bul(kokler)
    ihlaller: list[str] = []
    if not dosyalar:
        ihlaller.append("taranan dosya sayisi 0: kapi hicbir seyi denetlemiyor (--kok?)")
    for yol in dosyalar:
        ihlaller.extend(dosya_ihlalleri(yol, fonksiyon_siniri, dosya_siniri))
    return len(dosyalar), ihlaller


def argumanlar(argv: Sequence[str] | None) -> argparse.Namespace:
    ayristirici = argparse.ArgumentParser(description="Fonksiyon ve dosya uzunlugu kapisi")
    ayristirici.add_argument("--kok", type=Path, action="append", required=True)
    ayristirici.add_argument("--fonksiyon", type=int, required=True, help="en cok satir")
    ayristirici.add_argument("--dosya", type=int, required=True, help="en cok satir")
    return ayristirici.parse_args(argv)


def main(argv: Sequence[str] | None = None) -> int:
    args = argumanlar(argv)
    taranan, ihlaller = denetle(args.kok, args.fonksiyon, args.dosya)
    for ihlal in ihlaller:
        sys.stderr.write(f"UZUNLUK KAPISI KIRMIZI: {ihlal}\n")
    if ihlaller:
        return 1
    sys.stdout.write(f"uzunluk: {taranan} dosya tarandi, hepsi sinir icinde\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
