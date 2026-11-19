#!/usr/bin/env python3
"""Her yığın için ortak kapı kırma eklentisi: zizmor (iş akışı güvenlik denetimi, scripts/arac.py).

  ortak.zizmor.py liste [<ürün>]            -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  ortak.zizmor.py uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: pull_request_target tetikleyicisi (dangerous-triggers) ve SHA'ya sabitlenmemiş eylem
(unpinned-uses). Bozma yeni bir iş akışı dosyası ekler; geri alınca (git clean) dosya silinir.
"""

from __future__ import annotations

import sys
from pathlib import Path

LISTE = """\
zizmor-pull-request-target|python3 scripts/arac.py zizmor --offline --no-progress .github/workflows|dangerous-triggers
zizmor-sabitlenmemis-eylem|python3 scripts/arac.py zizmor --offline --no-progress .github/workflows|unpinned-uses
"""

PULL_REQUEST_TARGET = """\
name: kir
on:
  pull_request_target:
permissions:
  contents: read
jobs:
  kir:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - run: echo kir
"""

SABITLENMEMIS = """\
name: kir
on:
  push:
permissions:
  contents: read
jobs:
  kir:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
"""

SENARYOLAR = {
    "zizmor-pull-request-target": PULL_REQUEST_TARGET,
    "zizmor-sabitlenmemis-eylem": SABITLENMEMIS,
}


def uygula(ad: str, kok: str) -> int:
    akislar = Path(kok) / ".github/workflows"
    if not akislar.is_dir():
        sys.stderr.write(f"iş akışı dizini yok: {akislar}\n")
        return 1
    icerik = SENARYOLAR.get(ad)
    if icerik is None:
        sys.stderr.write(f"bilinmeyen senaryo: {ad}\n")
        return 1
    (akislar / "kir-zizmor.yml").write_text(icerik, encoding="utf-8")
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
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
    sys.stderr.write("kullanım: ortak.zizmor.py liste [<ürün>] | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
