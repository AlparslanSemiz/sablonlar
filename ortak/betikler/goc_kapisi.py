"""Goc kapisi (veritabani profili): goc dosyalari yalniz ileri eklenir.

  python3 scripts/goc_kapisi.py --dizin migrations --uzanti .sql [--taban REF]
Kurallar (ihlal: cikis 1, satir basi 'GOC KAPISI KIRMIZI'):
  1. Ad bicimi NNNN_ad<uzanti> (kucuk harf, rakam, alt cizgi); numaralar tekil ve bosluksuz artar.
  2. Geri alma (down/rollback/geri) gocu yok: geri donus yedekten ya da D1 Time Travel ile yapilir.
  3. Tabanda (varsayilan: origin/main ile ortak ata, yoksa HEAD) bulunan goc degistirilmez,
     silinmez, yeniden adlandirilmaz. Yeni davranis yeni goc dosyasiyla gelir.
Git deposu degilse 3. kural mesajla atlanir. Bu betik ortak/ altinda tek kaynaktir; urune copier ile
gelir, elle duzenlenmez.
"""

import argparse
import os
import re
import subprocess
import sys
from itertools import pairwise
from pathlib import Path

MESAJ = "GOC KAPISI KIRMIZI"
GERI_ADI = re.compile(r"(^|_)(down|rollback|geri|revert)(_|\.|$)")
DEGISMEZ_DURUM = ("M", "D", "R", "T", "C")


def ad_bulgulari(adlar: list[str], uzanti: str) -> list[str]:
    """Ad bicimi, geri alma adi ve numara sirasi bulgulari (adlar dizindeki dosya adlari)."""
    desen = re.compile(r"^(\d\d\d\d)_[a-z0-9_]+" + re.escape(uzanti) + "$")
    bulgu: list[str] = []
    numaralar: list[int] = []
    for ad in sorted(adlar):
        m = desen.match(ad)
        if not m:
            bulgu.append(f"{ad}: ad NNNN_ad{uzanti} bicimine uymuyor")
            continue
        if GERI_ADI.search(ad):
            bulgu.append(f"{ad}: geri alma gocu yazilmaz (ileri-only); geri donus yedekle yapilir")
        numaralar.append(int(m.group(1)))
    for onceki, sonraki in pairwise(numaralar):
        if sonraki == onceki:
            bulgu.append(f"{sonraki:04d}: ayni numarali iki goc")
        elif sonraki != onceki + 1:
            bulgu.append(f"{onceki:04d} -> {sonraki:04d}: numara atlandi")
    return bulgu


def _git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    # Sabit arac (git), kabuk yok, argv listesi (ruff S603/S607 urunde dosya bazinda acik).
    return subprocess.run(
        ["git", "-C", str(repo), *args],
        capture_output=True,
        text=True,
        check=False,
    )


def taban_bul(repo: Path, istenen: str | None) -> str | None:
    """Karsilastirma tabani: istenen ref ya da origin/main ile ortak ata; o da yoksa HEAD."""
    if _git(repo, "rev-parse", "--git-dir").returncode != 0:
        return None
    for aday in [istenen] if istenen else ["origin/main", "main"]:
        ata = _git(repo, "merge-base", "HEAD", aday)
        if ata.returncode == 0:
            return ata.stdout.strip()
    if istenen:
        return istenen
    return "HEAD" if _git(repo, "rev-parse", "-q", "--verify", "HEAD").returncode == 0 else None


def degisim_bulgulari(repo: Path, dizin: str, uzanti: str, taban: str) -> list[str]:
    """Tabandaki goclerden degisen, silinen ya da yeniden adlandirilanlar."""
    fark = _git(repo, "diff", "--name-status", "-M", taban, "--", dizin)
    if fark.returncode != 0:
        return [f"git diff {taban} basarisiz: {fark.stderr.strip()}"]
    bulgu: list[str] = []
    for satir in fark.stdout.splitlines():
        durum, *yollar = satir.split("\t")
        if durum[:1] in DEGISMEZ_DURUM and yollar[0].endswith(uzanti):
            bulgu.append(
                f"{yollar[0]}: uygulanmis goc degistirilemez ({durum[:1]}); yeni goc dosyasi yaz"
            )
    return bulgu


def denetle(repo: Path, dizin: str, uzanti: str, taban: str | None = None) -> list[str]:
    yol = repo / dizin
    if not yol.is_dir():
        return [f"{dizin}: goc dizini yok"]
    adlar = [p.name for p in yol.iterdir() if p.is_file() and p.suffix == uzanti]
    adlar = [a for a in adlar if a != "__init__.py"]
    bulgu = ad_bulgulari(adlar, uzanti)
    ref = taban_bul(repo, taban)
    if ref is None:
        sys.stdout.write(f"goc kapisi: git tabani yok, degismezlik denetimi atlandi ({dizin})\n")
    else:
        bulgu += degisim_bulgulari(repo, dizin, uzanti, ref)
    return bulgu


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--dizin", required=True)
    p.add_argument("--uzanti", required=True)
    p.add_argument("--taban", default=os.environ.get("GOC_TABAN") or None)
    a = p.parse_args(argv)
    bulgu = denetle(Path.cwd(), a.dizin, a.uzanti, a.taban)
    for b in bulgu:
        sys.stderr.write(f"{MESAJ}: {b}\n")
    if not bulgu:
        sys.stdout.write(f"goc kapisi yesil: {a.dizin} (ileri-only)\n")
    return 1 if bulgu else 0


if __name__ == "__main__":
    sys.exit(main())
