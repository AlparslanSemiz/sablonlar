#!/usr/bin/env python3
"""python-cli (urun) için mimari kuralı ve bağımlılık kapısı kırma eklentisi; gorev.py dene çağırır.

  python-cli.mimari.py liste [<urun>]            -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  python-cli.mimari.py uygula <ad> <urun>        -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)

Senaryolar: kardeş modül döngüsü (import-linter acyclic_siblings), adaptörü cli dışından import
(protected), _gizli modülü dışarıdan import (private_modules), broken_contract_guidance silme
(check_gates), bildirilmemiş ve geçişli bağımlılık (deptry DEP001, DEP003).
"""

# ruff: noqa: E501  # LISTE satırları regex içerir, bölünemez

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

LISTE = r"""mimari-dongu|uv run python -m scripts.gorev sinir|Kardes paketler dongusuz .*BROKEN
mimari-adaptor-importu|uv run python -m scripts.gorev sinir|Adaptorler yalniz cli baglama noktasindan import edilir .*BROKEN
mimari-ozel-modul|uv run python -m scripts.gorev sinir|Ozel moduller yalniz kendi paketinden import edilir .*BROKEN
mimari-rehber-silme|uv run python -m scripts.gorev kapi|KAPI UYUMU KIRMIZI
bagimlilik-eksik|uv run python -m scripts.gorev bagimlilik|DEP001.* .numpy. imported but missing
bagimlilik-gecisli|uv run python -m scripts.gorev bagimlilik|DEP003.* .annotated_types. imported but it is a transitive dependency
"""


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def paket_dizini(urun: str) -> Path:
    src = Path(urun) / "src"
    adaylar = list(
        e.name for e in os.scandir(src) if e.is_dir(follow_symlinks=False) and not e.name.endswith(".egg-info")
    ) if src.is_dir() else []
    if not adaylar:
        sys.stderr.write(f"HATA: {urun}/src altında paket yok\n")
        raise SystemExit(1)
    return src / adaylar[0]


def rehber_sil(yol: Path) -> int:
    """sed -i '/^broken_contract_guidance = /d'; sonra o önekli satır kaldıysa çıkış 1 (eski `! grep -q`)."""
    try:
        with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
            satirlar = f.read().split("\n")
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        return 2
    kalan = [s for s in satirlar if not s.startswith("broken_contract_guidance = ")]
    yaz(yol, "\n".join(kalan))
    return 1 if any(re.match("broken_contract_guidance", s) for s in kalan) else 0


def uygula(ad: str, urun: str) -> int:
    paket = paket_dizini(urun)
    adi = paket.name
    notlar = paket / "features/notes"
    if ad == "mimari-dongu":
        # core use_cases'i import eder, use_cases zaten core'u eder: kardeşler arasında döngü.
        yaz(
            notlar / "core.py",
            f"\nfrom {adi}.features.notes import use_cases as dongu_use_cases\n\nDONGU = dongu_use_cases\n",
            "a",
        )
    elif ad == "mimari-adaptor-importu":
        # Aynı özellikte yeni modül adaptörü import eder: yalnız "protected" kırılır.
        yaz(notlar / "kopru.py", f"from {adi}.features.notes import adapters\n\nKOPRU = adapters\n")
    elif ad == "mimari-ozel-modul":
        # _gizli yalnız features.notes içinden import edilebilir; kök paketten import yasak.
        yaz(notlar / "_gizli.py", "GIZLI = 1\n")
        yaz(paket / "gizli_kullanici.py", f"from {adi}.features.notes import _gizli\n\nOKUNAN = _gizli\n")
    elif ad == "mimari-rehber-silme":
        return rehber_sil(Path(urun) / "pyproject.toml")
    elif ad == "bagimlilik-eksik":
        yaz(paket / "bagimlilik_eksik.py", "import numpy\n\nSAYILAR = numpy\n")
    elif ad == "bagimlilik-gecisli":
        # pydantic'in bağımlılığı; pyproject'te doğrudan bildirilmediği için DEP003.
        yaz(paket / "bagimlilik_gecisli.py", "import annotated_types\n\nTIPLER = annotated_types\n")
    else:
        sys.stderr.write(f"HATA: bilinmeyen senaryo: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <urun>\n")
            return 2
        try:
            return uygula(argv[1], argv[2])
        except OSError as hata:
            sys.stderr.write(f"HATA: {hata}\n")
            return 1
    sys.stderr.write("kullanım: python-cli.mimari.py liste | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
