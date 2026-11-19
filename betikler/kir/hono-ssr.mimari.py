#!/usr/bin/env python3
"""hono-ssr mimari kurallarını (.dependency-cruiser.cjs) bilerek kırar (yalnız urun seviyesi).

  hono-ssr.mimari.py liste <ürün>        -> hono-ssr ürünlerinde ad|komut|regex satırları, aksi halde boş
  hono-ssr.mimari.py uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Regex her zaman kural adıyla başlar.
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
mimari-adaptor-baglama|npm run sinir|adaptor-yalniz-baglama-noktasindan: src/features/notlar/routes\\.tsx
mimari-cozulemeyen-modul|npm run sinir|cozulemeyen-modul-yok: src/shared/kir\\.ts
mimari-yetim-modul|npm run sinir|yetim-modul-yok: src/shared/kir\\.ts
mimari-routes-zod|npm run sinir|routes-zod-ister: src/features/kir/routes\\.tsx
mimari-gorunum-saf|npm run sinir|gorunum-saf: src/features/notlar/sayfalar\\.tsx
mimari-dongu-modul|npm run sinir|dongu-yok: src/shared/kir-
mimari-dongu-klasor|npm run sinir|dongu-yok-klasor: src/(platform|shared) -> src/(platform|shared)
"""


def secili(urun: Path) -> bool:
    cevap = urun / ".copier-answers.yml"
    return cevap.is_file() and re.search(r"^yigin: hono-ssr$", cevap.read_text(encoding="utf-8"), re.M) is not None


def yaz(urun: Path, yol: str, metin: str) -> None:
    hedef = urun / yol
    hedef.parent.mkdir(parents=True, exist_ok=True)
    hedef.write_text(metin, encoding="utf-8")


def basa_ekle(urun: Path, yol: str, satir: str) -> None:
    hedef = urun / yol
    eski = hedef.read_text(encoding="utf-8") if hedef.exists() else ""
    yaz(urun, yol, satir + eski)


SENARYOLAR: dict[str, Callable[[Path], None]] = {
    # routes.tsx adaptörü doğrudan import eder: yalnız src/index.tsx bağlayabilir (kural 8).
    "mimari-adaptor-baglama": lambda u: basa_ekle(u, "src/features/notlar/routes.tsx", 'import "./d1-depo";\n'),
    "mimari-cozulemeyen-modul": lambda u: yaz(u, "src/shared/kir.ts", 'import "./yok-boyle-bir-dosya";\n'),
    "mimari-yetim-modul": lambda u: yaz(u, "src/shared/kir.ts", "export const yetim = 1;\n"),
    "mimari-routes-zod": lambda u: yaz(
        u, "src/features/kir/routes.tsx", 'import { uuidV7 } from "../../shared/ids";\n\nexport const kir = uuidV7;\n'
    ),
    # görünüm kullanım durumunu import eder (veri routes.tsx'ten prop olarak gelmeli).
    "mimari-gorunum-saf": lambda u: basa_ekle(u, "src/features/notlar/sayfalar.tsx", 'import "./use-cases";\n'),
    "mimari-dongu-modul": lambda u: (
        yaz(u, "src/shared/kir-a.ts", 'import "./kir-b";\n'),
        yaz(u, "src/shared/kir-b.ts", 'import "./kir-a";\n'),
    )
    and None,
    # shared -> platform -> shared: modül döngüsü yok, klasörler arası döngü var.
    "mimari-dongu-klasor": lambda u: (
        yaz(u, "src/shared/kir-a.ts", 'import { kirB } from "../platform/kir-b";\n\nexport const kirA = kirB;\n'),
        yaz(u, "src/platform/kir-b.ts", 'import { uuidV7 } from "../shared/ids";\n\nexport const kirB = uuidV7;\n'),
    )
    and None,
}


def degisti(urun: Path) -> bool:
    durum = subprocess.run(["git", "-C", str(urun), "status", "--porcelain"], capture_output=True, text=True, check=False)
    return durum.returncode != 0 or bool(durum.stdout.strip())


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
        if not degisti(Path(argv[2])):
            sys.stderr.write(f"bozma uygulanmadı: {argv[1]}\n")
            return 1
        return 0
    sys.stderr.write("kullanım: hono-ssr.mimari.py liste <ürün> | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
