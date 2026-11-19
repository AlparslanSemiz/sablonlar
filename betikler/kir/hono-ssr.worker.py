#!/usr/bin/env python3
"""hono-ssr Worker kapılarını (tip kayması, paket boyutu, boyut eşiği gevşetme) bilerek kırar.

  hono-ssr.worker.py liste <ürün>        -> hono-ssr ürünlerinde ad|komut|regex satırları, aksi halde boş
  hono-ssr.worker.py uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

from __future__ import annotations

import base64
import json
import os
import re
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
worker-tip-kaymasi|npm run tipler:kontrol|^worker-configuration\\.d\\.ts eski \\(wrangler\\.jsonc değişti\\)
worker-dry-run-main-yok|npm run boyut|dry-run başarısız
worker-kb-asimi|npm run boyut|boyut kapısı kırıldı: worker paketi
boyut-sinir-gevsetme|npm run kapi|--sinir 500 > worker_kb [0-9]+ kB
"""


def secili(urun: Path) -> bool:
    cevap = urun / ".copier-answers.yml"
    return cevap.is_file() and re.search(r"^yigin: hono-ssr$", cevap.read_text(encoding="utf-8"), re.M) is not None


def degistir(urun: Path, yol: str, eski: str, yeni: str) -> None:
    hedef = urun / yol
    metin = hedef.read_text(encoding="utf-8")
    if eski not in metin:
        sys.exit(f"{yol}: beklenen metin yok: {eski!r}")
    hedef.write_text(metin.replace(eski, yeni, 1), encoding="utf-8")


def kb_asimi(urun: Path) -> None:
    # ~330 kB base64 (sıkışmaz): paket worker_kb'yi aşar; yan etkili satır ağaç sallamada elenmez.
    veri = base64.b64encode(os.urandom(250_000)).decode()
    with (urun / "src" / "index.tsx").open("a", encoding="utf-8") as f:
        f.write(f'Reflect.set(globalThis, "kirVeri", "{veri}");\n')


def sinir_gevset(urun: Path) -> None:
    yol = urun / "package.json"
    paket = json.loads(yol.read_text(encoding="utf-8"))
    paket["scripts"]["boyut"] = re.sub(r"--sinir[=\s]+[0-9.]+", "--sinir 500", paket["scripts"]["boyut"])
    yol.write_text(json.dumps(paket, indent=2, ensure_ascii=False), encoding="utf-8")


SENARYOLAR: dict[str, Callable[[Path], None]] = {
    "worker-tip-kaymasi": lambda u: degistir(
        u, "wrangler.jsonc", '"LOG_LEVEL": "info",', '"LOG_LEVEL": "info",\n    "KIR_DEGISKENI": "x",'
    ),
    "worker-dry-run-main-yok": lambda u: degistir(u, "wrangler.jsonc", '"main": "src/index.tsx"', '"main": "src/yok.tsx"'),
    "worker-kb-asimi": kb_asimi,
    "boyut-sinir-gevsetme": sinir_gevset,
}


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"] and len(argv) == 2:
        if secili(Path(argv[1])):
            sys.stdout.write(LISTE)
        return 0
    if len(argv) == 3 and argv[0] == "uygula":
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen senaryo: {argv[1]}\n")
            return 1
        islev(Path(argv[2]))
        return 0
    sys.stderr.write("kullanım: hono-ssr.worker.py liste <ürün> | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
