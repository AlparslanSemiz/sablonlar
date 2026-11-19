#!/usr/bin/env python3
"""hono-workers worker boyutu bütçesini bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  hono-workers.boyut.py liste [<ürün>]     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  hono-workers.boyut.py uygula <ad> <ürün> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryo: scripts.boyut içindeki `--sinir` değeri 500'e büyütülür (worker_kb eşiğinin üstü); check_gates
(kapi_ek.py) ürüne üretilmiş worker_kb ile karşılaştırır. Worker'ın kendi aşımı (paket büyüyünce
worker-boyutu.mjs kırmızı) hono-workers.py'dedir.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
boyut-sinir-gevsetme|npm run kapi|--sinir 500 > worker_kb [0-9]+ kB
"""


def boyut_sinir_gevsetme(urun: Path) -> None:
    yol = urun / "package.json"
    with yol.open(encoding="utf-8") as f:
        paket = json.load(f)
    boyut = paket["scripts"]["boyut"]
    yeni = re.sub(r"--sinir[=\s]+[0-9.]+", "--sinir 500", boyut)
    if yeni == boyut:
        sys.exit("scripts.boyut içinde --sinir bulunamadı")
    paket["scripts"]["boyut"] = yeni
    with yol.open("w", encoding="utf-8") as f:
        json.dump(paket, f, indent=2, ensure_ascii=False)


SENARYOLAR: dict[str, Callable[[Path], None]] = {"boyut-sinir-gevsetme": boyut_sinir_gevsetme}


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen kapı: {argv[1]}\n")
            return 2
        islev(Path(argv[2]))
        return 0
    sys.stderr.write("kullanım: hono-workers.boyut.py liste [<ürün>] | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
