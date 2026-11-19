#!/usr/bin/env python3
"""vite-react paket boyutu bütçesini bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  vite-react.boyut.py liste [<ürün>]     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  vite-react.boyut.py uygula <ad> <ürün> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: dist aşımı (public/ altına sıkıştırılamaz bir dosya; dist-tek'e girmez, çünkü o derlemede
publicDir kapalıdır), dist-tek aşımı (JS'e gömülen sıkıştırılamaz bir dizge; dist'e de girer, ama komut
yalnız build:tek koşar, dist önceki yeşil derlemeden kalır) ve limit gevşetme (check_gates).
Sıkıştırılamaz içerik sabit tohumlu üretilir (rastgelelik yok: koşular aynıdır). Her komut, geri alındıktan
sonra da çıktıyı yeniden ürettiği için bozuk çıktı yeşil sonucu etkilemez.
"""

from __future__ import annotations

import base64
import random
import re
import sys
from pathlib import Path

LISTE = """\
boyut-dist-asimi|npm run build && npm run boyut|Package size limit has exceeded
boyut-dist-tek-asimi|npm run build:tek && npm run boyut|Package size limit has exceeded
boyut-limit-gevsetme|npm run kapi|limiti 500 kB > paket_kb [0-9]+ kB
"""


def sikismaz(adet: int) -> bytes:
    """Sabit tohumlu rastgele bayt: gzip ile küçülmez."""
    return random.Random(7).randbytes(adet)


def oku(yol: Path) -> str:
    try:
        with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
            return f.read()
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None


def yaz(yol: Path, metin: str) -> None:
    with yol.open("w", encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def uygula(ad: str, kok: str) -> int:
    urun = Path(kok)
    if not (urun / "src").is_dir():
        sys.stderr.write(f"ürün src dizini yok: {kok}\n")
        return 1
    if ad == "boyut-dist-asimi":
        # 130 kB sıkıştırılamaz dosya: dist ~235 kB gzip (sınır paket_kb).
        (urun / "public/kir.bin").write_bytes(sikismaz(130000))
    elif ad == "boyut-dist-tek-asimi":
        # 60.000 bayt -> 80.000 karakterlik base64 dizge, main.tsx'ten içe alınır (ağaç sallamaya takılmaz).
        yaz(urun / "src/shared/kir.ts", 'export const kir = "' + base64.b64encode(sikismaz(60000)).decode() + '";\n')
        main_tsx = urun / "src/main.tsx"
        metin = oku(main_tsx)
        if metin:
            ek = 'import { kir } from "./shared/kir.ts";\n(globalThis as Record<string, unknown>).kir = kir;\n'
            yaz(main_tsx, ek + metin)
        return 0 if "shared/kir.ts" in oku(main_tsx) else 1
    elif ad == "boyut-limit-gevsetme":
        yol = urun / ".size-limit.json"
        rx = re.compile(r'"limit": "[0-9.]* kB"')
        yaz(yol, "\n".join(rx.sub(lambda _: '"limit": "500 kB"', s, count=1) for s in oku(yol).split("\n")))
        return 0 if '"limit": "500 kB"' in oku(yol) else 1
    else:
        sys.stderr.write(f"bilinmeyen kapı: {ad}\n")
        return 2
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
    sys.stderr.write("kullanım: vite-react.boyut.py liste [<ürün>] | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
