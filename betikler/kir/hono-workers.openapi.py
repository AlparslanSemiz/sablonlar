#!/usr/bin/env python3
"""hono-workers: OpenAPI kırıcı değişiklik kapısı (oasdiff breaking, scripts/arac.py). Taban ürünün
HEAD'indeki docs/openapi.json'dur (PR'da node-kontrol.yml taban daldan okur, burada git HEAD).

  hono-workers.openapi.py liste [<ürün>]            -> hono-workers ürünlerinde ad|komut|regex, aksi halde boş
  hono-workers.openapi.py uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryo: POST /v1/links'in başarı yanıtı (201) silinir -> oasdiff "response-success-status-removed".
"""

from __future__ import annotations

import json
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
openapi-kirici-degisiklik|git show HEAD:docs/openapi.json >.git/openapi-taban.json \
&& python3 scripts/arac.py oasdiff breaking --fail-on ERR .git/openapi-taban.json docs/openapi.json\
|response-success-status-removed
"""


def secili(urun: Path) -> bool:
    cevap = urun / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    with cevap.open(encoding="utf-8", newline="") as f:
        return "yigin: hono-workers" in f.read().split("\n")


def kirici_degisiklik(urun: Path) -> None:
    yol = urun / "docs/openapi.json"
    with yol.open(encoding="utf-8") as f:
        belge = json.load(f)
    del belge["paths"]["/v1/links"]["post"]["responses"]["201"]
    with yol.open("w", encoding="utf-8") as f:
        json.dump(belge, f, indent=2, sort_keys=True, ensure_ascii=False)
        f.write("\n")


SENARYOLAR: dict[str, Callable[[Path], None]] = {"openapi-kirici-degisiklik": kirici_degisiklik}


def degisti(urun: Path) -> bool:
    durum = subprocess.run(
        ["git", "-C", str(urun), "status", "--porcelain"], capture_output=True, text=True, check=False
    )
    return bool(durum.stdout.strip())


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        if secili(Path(argv[1])):
            sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen senaryo: {argv[1]}\n")
            return 1
        islev(Path(argv[2]))
        if not degisti(Path(argv[2])):
            sys.stderr.write(f"bozma uygulanmadı: {argv[1]}\n")
            return 1
        return 0
    sys.stderr.write("kullanım: hono-workers.openapi.py liste <ürün> | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
