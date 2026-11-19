#!/usr/bin/env python3
"""hono-workers mimari kurallarını (.dependency-cruiser.cjs: kural 8, çözülemeyen modül, yetim, required zod,
döngü) bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi). Regex her zaman kural adıdır.

  hono-workers.mimari.py liste <ürün>        -> hono-workers ürünlerinde ad|komut|regex satırları, aksi halde boş
  hono-workers.mimari.py uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

from __future__ import annotations

import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = r"""mimari-adaptor-baglama|npm run sinir|adaptor-yalniz-baglama-noktasindan: src/features/links/routes\.ts
mimari-cozulemeyen-modul|npm run sinir|cozulemeyen-modul-yok: src/shared/kir\.ts
mimari-yetim-modul|npm run sinir|yetim-modul-yok: src/shared/kir\.ts
mimari-routes-zod|npm run sinir|routes-zod-ister: src/features/kir/routes\.ts
mimari-dongu-modul|npm run sinir|dongu-yok: src/shared/kir-
mimari-dongu-klasor|npm run sinir|dongu-yok-klasor: src/(platform|shared) -> src/(platform|shared)
"""


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", newline="") as f:
        return f.read()


def yaz(yol: Path, metin: str) -> None:
    with yol.open("w", encoding="utf-8", newline="") as f:
        f.write(metin)


def secili(urun: Path) -> bool:
    cevap = urun / ".copier-answers.yml"
    return cevap.is_file() and "yigin: hono-workers" in oku(cevap).split("\n")


def basa_ekle(yol: Path, satir: str) -> None:
    """`sed -i '1i satir'`: boş dosyada GNU sed hiçbir şey yapmaz."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def routes_zod(urun: Path) -> None:
    (urun / "src/features/kir").mkdir(parents=True, exist_ok=True)
    metin = 'import { uuidV7 } from "../../shared/ids";\n\nexport const kir = uuidV7;\n'
    yaz(urun / "src/features/kir/routes.ts", metin)


def dongu_modul(urun: Path) -> None:
    yaz(urun / "src/shared/kir-a.ts", 'import "./kir-b";\n')
    yaz(urun / "src/shared/kir-b.ts", 'import "./kir-a";\n')


def dongu_klasor(urun: Path) -> None:
    # shared -> platform -> shared: modül döngüsü yok, klasörler arası döngü var.
    yaz(urun / "src/shared/kir-a.ts", 'import { kirB } from "../platform/kir-b";\n\nexport const kirA = kirB;\n')
    yaz(urun / "src/platform/kir-b.ts", 'import { uuidV7 } from "../shared/ids";\n\nexport const kirB = uuidV7;\n')


SENARYOLAR: dict[str, Callable[[Path], None]] = {
    # routes.ts adaptörü doğrudan import eder: yalnız src/index.ts bağlayabilir (kural 8).
    "mimari-adaptor-baglama": lambda u: basa_ekle(u / "src/features/links/routes.ts", 'import "./d1-store";'),
    "mimari-cozulemeyen-modul": lambda u: yaz(u / "src/shared/kir.ts", 'import "./yok-boyle-bir-dosya";\n'),
    "mimari-yetim-modul": lambda u: yaz(u / "src/shared/kir.ts", "export const yetim = 1;\n"),
    "mimari-routes-zod": routes_zod,
    "mimari-dongu-modul": dongu_modul,
    "mimari-dongu-klasor": dongu_klasor,
}


def degisti(urun: Path) -> bool:
    durum = subprocess.run(
        ["git", "-C", str(urun), "status", "--porcelain"], capture_output=True, text=True, check=False
    )
    return bool(durum.stdout.strip())


def uygula(ad: str, urun: Path) -> int:
    if not (urun / "src/shared/ids.ts").is_file():
        sys.stderr.write(f"src/shared/ids.ts yok: {urun}\n")
        return 1
    islev = SENARYOLAR.get(ad)
    if islev is None:
        sys.stderr.write(f"bilinmeyen senaryo: {ad}\n")
        return 1
    islev(urun)
    if not degisti(urun):
        sys.stderr.write(f"bozma uygulanmadı: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        if secili(Path(argv[1])):
            sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) < 3 or not argv[1] or not argv[2]:
            sys.stderr.write("kullanım: uygula <ad> <urun>\n")
            return 1
        return uygula(argv[1], Path(argv[2]))
    sys.stderr.write("kullanım: hono-workers.mimari.py liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
