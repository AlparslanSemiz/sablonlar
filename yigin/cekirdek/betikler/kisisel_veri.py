"""Kisisel veri kapisi: git'in izledigi ve izlemedigi metin dosyalarinda gercek e-posta deseni.

Yalniz `dosya:satir` basilir (e-posta metni basilmaz). example/test/invalid/localhost alanlari ve
noreply adresleri kurgusal sayilir. Hic dosya taranmazsa kapi kirmizidir (sessiz yesil yok).
Kullanim: python betikler/kisisel_veri.py [--repo .]
"""

import argparse
import re
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path

EPOSTA = re.compile(
    r"(?<![\w.%+-])([A-Za-z0-9][A-Za-z0-9._%+-]*)@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})\b"
)
KURGUSAL_SONLAR = frozenset({"invalid", "test", "example", "localhost"})
IZINLI_YEREL = frozenset({"git", "noreply"})
ATLANAN_DIZINLER = frozenset(
    {".git", ".venv", ".iz", "__pycache__", ".ruff_cache", ".pytest_cache", "node_modules"}
)
ATLANAN_UZANTILAR = frozenset({".db", ".sqlite", ".sqlite3", ".lock"})


def gercek_mi(yerel: str, alan: str) -> bool:
    """Kurgusal alan ya da noreply/git yerel parcasi degilse gercek sayilir."""
    etiketler = alan.lower().split(".")
    kurgusal = etiketler[-1] in KURGUSAL_SONLAR or "example" in etiketler[:-1]
    izinli = alan.lower().endswith("users.noreply.github.com") or yerel.lower() in IZINLI_YEREL
    return not (kurgusal or izinli)


def dosyalar(repo: Path) -> list[Path]:
    """Git deposunda izlenen + izlenmeyen (gitignore disi) dosyalar; git yoksa dizin gezilir."""
    bitti = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
        cwd=repo,
        capture_output=True,
        check=False,
    )
    if bitti.returncode == 0:
        adlar = [a for a in bitti.stdout.decode("utf-8").split("\0") if a]
        return [repo / a for a in adlar if (repo / a).is_file()]
    return [
        y
        for y in repo.rglob("*")
        if y.is_file() and not ATLANAN_DIZINLER & set(y.relative_to(repo).parts)
    ]


def metin_oku(yol: Path) -> str | None:
    """Metin icerigi; ikili, veritabani, kilit ve okunamayan dosya icin None."""
    if yol.suffix.lower() in ATLANAN_UZANTILAR:
        return None
    try:
        ham = yol.read_bytes()
    except OSError:
        return None
    if b"\0" in ham:
        return None
    try:
        return ham.decode("utf-8")
    except UnicodeDecodeError:
        return ham.decode("latin-1")  # UTF-8 degilse de taranir: ASCII e-posta korunur


def satir_bulgulari(metin: str) -> list[int]:
    """Gercek e-posta iceren satir numaralari (1'den)."""
    return [
        no
        for no, satir in enumerate(metin.splitlines(), start=1)
        if any(gercek_mi(e.group(1), e.group(2)) for e in EPOSTA.finditer(satir))
    ]


def tara(repo: Path) -> tuple[int, list[str]]:
    """(taranan metin dosyasi sayisi, ['dosya:satir', ...])."""
    taranan, bulgular = 0, []
    for yol in dosyalar(repo):
        metin = metin_oku(yol)
        if metin is None:
            continue
        taranan += 1
        bulgular += [f"{yol.relative_to(repo).as_posix()}:{no}" for no in satir_bulgulari(metin)]
    return taranan, bulgular


def main(argv: Sequence[str] | None = None) -> int:
    ayristirici = argparse.ArgumentParser(description="Gercek e-posta deseni taramasi")
    ayristirici.add_argument("--repo", type=Path, default=Path())
    taranan, bulgular = tara(ayristirici.parse_args(argv).repo)
    if taranan == 0:
        sys.stderr.write("KISISEL VERI KIRMIZI: hic metin dosyasi taranmadi (0 dosya)\n")
        return 1
    for bulgu in bulgular:
        sys.stderr.write(f"KISISEL VERI KIRMIZI: {bulgu}: gercek e-posta deseni\n")
    if not bulgular:
        sys.stdout.write(f"kisisel-veri: {taranan} metin dosyasi tarandi, gercek e-posta yok\n")
    return 1 if bulgular else 0


if __name__ == "__main__":
    raise SystemExit(main())
