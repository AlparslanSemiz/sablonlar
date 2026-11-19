#!/usr/bin/env python3
"""vite-react mimari kuralları (.dependency-cruiser.cjs: kural 8, çözülemeyen modül, yetim, döngü) bilerek kırar.

gorev.py dene çağırır; yalnız urun seviyesi. Regex her zaman kural adıdır.

  vite-react.mimari.py liste <ürün>        -> vite-react ürünlerinde ad|komut|regex satırları, aksi halde boş
  vite-react.mimari.py uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

# ruff: noqa: E501  # LISTE satırları regex içerir, bölünemez

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

LISTE = r"""mimari-platform-baglama|npm run sinir|adapters-only-from-compose: src/app/App\.tsx -> src/platform/
mimari-store-baglama|npm run sinir|adapters-only-from-compose: src/app/ErrorBoundary\.tsx -> src/features/tasks/local-storage-store
mimari-cozulemeyen-modul|npm run sinir|no-unresolvable: src/shared/kir\.ts
mimari-yetim-modul|npm run sinir|no-orphans: src/shared/kir\.ts
mimari-dongu-modul|npm run sinir|no-circular: src/shared/kir-
mimari-dongu-klasor|npm run sinir|no-circular-folders: src/(platform|shared) -> src/(platform|shared)
"""


def secili(urun: str) -> bool:
    cevap = Path(urun) / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    with cevap.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
        return "yigin: vite-react" in f.read().split("\n")


def yaz(yol: Path, metin: str) -> None:
    with yol.open("w", encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def sed_basa_ekle(yol: Path, satir: str) -> None:
    """sed -i '1i satir': ilk satırdan önce ekler (boş dosyada hiçbir şey yapmaz)."""
    try:
        with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
            metin = f.read()
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None
    if metin:
        yaz(yol, satir + "\n" + metin)


def degisiklik_var(urun: str) -> bool:
    try:
        cikti = subprocess.run(
            ["git", "-C", urun, "status", "--porcelain"], capture_output=True, text=True, check=False
        ).stdout
    except OSError:
        return False
    return bool(cikti.strip("\n"))


def uygula(ad: str, kok: str) -> int:
    urun = Path(kok)
    kir = urun / "src/shared/kir.ts"
    if not (urun / "src/shared/ids.ts").is_file():
        sys.stderr.write(f"src/shared/ids.ts yok: {kok}\n")
        return 1
    if ad == "mimari-platform-baglama":
        # app/ (compose.ts dışı) platform adaptörünü import eder: yalnız compose.ts bağlayabilir (kural 8).
        sed_basa_ekle(urun / "src/app/App.tsx", 'import "../platform/web/bildirim.ts";')
    elif ad == "mimari-store-baglama":
        sed_basa_ekle(urun / "src/app/ErrorBoundary.tsx", 'import "../features/tasks/local-storage-store.ts";')
    elif ad == "mimari-cozulemeyen-modul":
        yaz(kir, 'import "./yok-boyle-bir-dosya.ts";\n')
    elif ad == "mimari-yetim-modul":
        yaz(kir, "export const yetim = 1;\n")
    elif ad == "mimari-dongu-modul":
        yaz(urun / "src/shared/kir-a.ts", 'import "./kir-b.ts";\n')
        yaz(urun / "src/shared/kir-b.ts", 'import "./kir-a.ts";\n')
    elif ad == "mimari-dongu-klasor":
        # shared -> platform -> shared: modül döngüsü yok, klasörler arası döngü var.
        yaz(
            urun / "src/shared/kir-a.ts",
            'import { kirB } from "../platform/kir-b.ts";\n\nexport const kirA = kirB;\n',
        )
        yaz(
            urun / "src/platform/kir-b.ts",
            'import { newId } from "../shared/ids.ts";\n\nexport const kirB = newId;\n',
        )
    else:
        sys.stderr.write(f"bilinmeyen senaryo: {ad}\n")
        return 1
    if not degisiklik_var(kok):
        sys.stderr.write(f"bozma uygulanmadı: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        urun = argv[1] if len(argv) > 1 else ""
        if not urun:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        if secili(urun):
            sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("ad\n")
            return 1
        if len(argv) < 3 or not argv[2]:
            sys.stderr.write("urun\n")
            return 1
        try:
            return uygula(argv[1], argv[2])
        except OSError as hata:
            sys.stderr.write(f"HATA: {hata}\n")
            return 1
    sys.stderr.write("kullanım: vite-react.mimari.py liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
