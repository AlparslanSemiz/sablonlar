#!/usr/bin/env python3
"""CI'daki is akisi ve arac denetimlerinin yerel karsiligi (K36: tek giris, Python).

Kullanim:
  python3 scripts/yerel_kontrol.py is-akisi   actionlint ve zizmor --offline (scripts/arac.py ile,
                                              sabit surum ve sha256); ag ya da arac indirilemezse
                                              ya da sistem Linux degilse acik ATLANDI, cikis 0
  python3 scripts/yerel_kontrol.py araclar    kurulu gitleaks, arac.py'deki sabit surumle ayni mi
                                              (degilse cikis 1); lefthook git kancasi kurulu mu
                                              (degilse yalniz UYARI, cikis 0)
Bu dosya ortak/ altinda tek kaynaktir; urune copier ile gelir, elle duzenlenmez.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

from arac import ARACLAR

BETIKLER = Path(__file__).resolve().parent
IS_AKISLARI = Path(".github") / "workflows"
INDIRME_HATASI = "indirilemedi"
SURUM = re.compile(r"\d+\.\d+\.\d+")
Cikti = Callable[[str], None]
Kos = Callable[[list[str]], "subprocess.CompletedProcess[str]"]


def yaz(metin: str) -> None:
    sys.stdout.write(metin + "\n")


def kos(argv: list[str]) -> subprocess.CompletedProcess[str]:
    """Komutu kosar; stdout ve stderr yakalanir (indirme hatasi ayirt edilsin diye)."""
    return subprocess.run(argv, capture_output=True, text=True, check=False)


def arac_kos(ad: str, argumanlar: list[str], kos_: Kos, yaz_: Cikti) -> int:
    """arac.py ile araci kosar; indirme basarisizsa (ag yok) atlar, digerinde cikis kodunu verir."""
    sonuc = kos_([sys.executable, str(BETIKLER / "arac.py"), ad, *argumanlar])
    hata = sonuc.stderr or ""
    sys.stdout.write(sonuc.stdout or "")
    if sonuc.returncode == 1 and INDIRME_HATASI in hata:
        yaz_(f"ATLANDI: {ad} (indirilemedi; ag ya da arac yok): {hata.strip()}")
        return 0
    if hata:
        sys.stderr.write(hata)
    return sonuc.returncode


def is_akisi(kok: Path = Path(), kos_: Kos = kos, yaz_: Cikti = yaz) -> int:
    """actionlint ve zizmor --offline; is akisi dizini yoksa acik atlama mesaji."""
    if not any((kok / IS_AKISLARI).glob("*.y*ml")):
        yaz_(f"ATLANDI: is-akisi ({IS_AKISLARI} altinda is akisi yok)")
        return 0
    if sys.platform != "linux":
        yaz_(f"ATLANDI: is-akisi (arac.py yalniz linux-x64 indirir, burasi {sys.platform})")
        return 0
    kodlar = [
        arac_kos("actionlint", [], kos_, yaz_),
        arac_kos("zizmor", ["--offline", "--no-progress", str(IS_AKISLARI)], kos_, yaz_),
    ]
    return next((k for k in kodlar if k != 0), 0)


def gitleaks_surumu(kos_: Kos) -> str | None:
    """Kurulu gitleaks surumu; kurulu degilse ya da okunamazsa None."""
    if shutil.which("gitleaks") is None:
        return None
    try:
        cikti = kos_(["gitleaks", "version"]).stdout or ""
    except OSError:
        return None
    eslesme = SURUM.search(cikti)
    return eslesme.group(0) if eslesme else None


def gitleaks_denetle(kos_: Kos, yaz_: Cikti) -> int:
    """Kurulu gitleaks sabit surumden farkliysa 1; kurulu degilse UYARI (gizli kapisi kirar)."""
    sabit = ARACLAR["gitleaks"].surum
    kurulu = gitleaks_surumu(kos_)
    if kurulu is None:
        yaz_(f"UYARI: gitleaks kurulu degil ya da surumu okunamadi (sabit surum {sabit})")
        return 0
    if kurulu != sabit:
        yaz_(f"KIRMIZI: gitleaks {kurulu} kurulu, sabit surum {sabit} (arac.py ile ayni olmali)")
        return 1
    yaz_(f"gitleaks {kurulu}: sabit surumle ayni")
    return 0


def lefthook_denetle(kok: Path, kos_: Kos, yaz_: Cikti) -> int:
    """lefthook git kancasi (pre-commit) kurulu mu; degilse UYARI, cikis hep 0."""
    try:
        sonuc = kos_(["git", "-C", str(kok), "rev-parse", "--git-path", "hooks"])
    except OSError:
        sonuc = None
    if sonuc is None or sonuc.returncode != 0:
        yaz_("ATLANDI: lefthook denetimi (git deposu degil)")
        return 0
    kanca = kok / (sonuc.stdout or "").strip() / "pre-commit"
    kurulu = kanca.is_file() and "lefthook" in kanca.read_text(encoding="utf-8", errors="replace")
    yaz_("lefthook kancasi kurulu" if kurulu else "UYARI: lefthook kurulu degil (lefthook install)")
    return 0


def araclar(kok: Path = Path(), kos_: Kos = kos, yaz_: Cikti = yaz) -> int:
    """Arac denetimleri: gitleaks surumu (kirmizi olabilir), lefthook (yalniz uyari)."""
    kod = gitleaks_denetle(kos_, yaz_)
    lefthook_denetle(kok, kos_, yaz_)
    return kod


ADIMLAR = {"is-akisi": is_akisi, "araclar": araclar}


def main(argv: list[str] | None = None) -> int:
    """`yerel_kontrol.py <is-akisi|araclar>`; baska bir sey kullanim yazar, cikis 2."""
    adim = ADIMLAR.get(" ".join(sys.argv[1:] if argv is None else argv))
    if adim is None:
        sys.stderr.write("kullanim: yerel_kontrol.py is-akisi | araclar\n")
        return 2
    return adim()


if __name__ == "__main__":
    sys.exit(main())
