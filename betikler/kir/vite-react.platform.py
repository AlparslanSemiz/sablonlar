#!/usr/bin/env python3
"""vite-react platform katmanı kapılarını bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  vite-react.platform.py liste [<ürün>]     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  vite-react.platform.py uygula <ad> <ürün> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Platform satırları her vite-react ürününde geçerlidir; Tauri satırları yalnız .copier-answers.yml'de
`masaustu: true` ise listelenir.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

LISTE = r"""features-platform|npm run sinir|features-not-to-platform
web-tauri|npm run sinir|platform-web-not-to-tauri
platform-app|npm run sinir|platform-not-to-app
min-version|npm run test|min_version
surum-uyumsuz|npm run build|surum\.json version
"""

LISTE_TAURI = r"""tauri-pubkey-bozuk|node scripts/tauri-dogrula.mjs|updater\.pubkey geçersiz
tauri-endpoint-http|node scripts/tauri-dogrula.mjs|updater\.endpoints yalnız https
tauri-izin-genis|node scripts/tauri-dogrula.mjs|izin izinli listede değil
tauri-imza-kimligi|node scripts/tauri-dogrula.mjs|bundle\.macOS\.signingIdentity "-" olmalı
tauri-anahtar-duz-metin|node scripts/tauri-dogrula.mjs|yalnız secrets bağlamından
"""


def masaustu_mu(urun: str) -> bool:
    if not urun:
        return False
    cevap = Path(urun) / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    with cevap.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
        return any(re.search(r"^masaustu: *true *$", s) for s in f.read().split("\n"))


def oku(yol: Path) -> str:
    try:
        with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
            return f.read()
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def sed_degistir(yol: Path, desen: str, yeni: str) -> None:
    """sed -i 's/desen/yeni/': her satırda ilk eşleşme."""
    rx = re.compile(desen)
    yaz(yol, "\n".join(rx.sub(lambda _: yeni, s, count=1) for s in oku(yol).split("\n")))


def sed_basa_ekle(yol: Path, satir: str) -> None:
    """sed -i '1i satir': ilk satırdan önce ekler (boş dosyada hiçbir şey yapmaz)."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def surum_bozma(yol: Path, ad: str) -> None:
    with yol.open(encoding="utf-8") as f:
        bilgi = json.load(f)
    # min-version: desteklenen en eski sürüm yayınlanan sürümü aşar; surum-uyumsuz: package.json ile ayrışır.
    bilgi["min_version" if ad == "min-version" else "version"] = "99.0.0"
    with yol.open("w", encoding="utf-8") as f:
        json.dump(bilgi, f)


def uygula(ad: str, kok: str) -> int:
    urun = Path(kok)
    conf = urun / "src-tauri/tauri.conf.json"
    yetki = urun / "src-tauri/capabilities/default.json"
    akis = urun / ".github/workflows/masaustu-surum.yml"
    bildirim = urun / "src/platform/web/bildirim.ts"
    # sed ardından grep: değişiklik hedefi yoksa çıkış 1.
    sed_ve_dogrula = {
        "tauri-pubkey-bozuk": (conf, r'"pubkey": "[^"]*"', '"pubkey": "yanlis anahtar"', "yanlis anahtar"),
        "tauri-endpoint-http": (conf, r'"https://github.com', '"http://github.com', "http://github.com"),
        "tauri-izin-genis": (yetki, r'"core:default"', '"core:default", "fs:default"', "fs:default"),
        "tauri-imza-kimligi": (
            conf,
            r'"signingIdentity": "-"',
            '"signingIdentity": "Developer ID Application: Kurgusal"',
            "Developer ID Application: Kurgusal",
        ),
        "tauri-anahtar-duz-metin": (
            akis,
            r"\$\{\{ secrets.TAURI_SIGNING_PRIVATE_KEY \}\}",
            "dW50cnVzdGVk",
            "dW50cnVzdGVk",
        ),
    }
    if ad == "features-platform":
        # features/ platform adaptörünü import eder (yön tersine döner).
        sed_basa_ekle(
            urun / "src/features/tasks/components/TaskList.tsx", 'import "../../../platform/web/bildirim.ts";'
        )
    elif ad == "web-tauri":
        (urun / "src/platform/tauri").mkdir(parents=True, exist_ok=True)
        yaz(urun / "src/platform/tauri/kir.ts", "export const kir = 1;\n")
        sed_basa_ekle(bildirim, 'import "../tauri/kir.ts";')
    elif ad == "platform-app":
        sed_basa_ekle(bildirim, 'import "../../app/compose.ts";')
    elif ad in ("min-version", "surum-uyumsuz"):
        surum_bozma(urun / "public/surum.json", ad)
    elif ad in sed_ve_dogrula:
        yol, desen, yeni, aranan = sed_ve_dogrula[ad]
        sed_degistir(yol, desen, yeni)
        return 0 if re.search(aranan, oku(yol)) else 1
    else:
        sys.stderr.write(f"bilinmeyen kapı: {ad}\n")
        return 2
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        if masaustu_mu(argv[1] if len(argv) > 1 else ""):
            sys.stdout.write(LISTE_TAURI)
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
    sys.stderr.write("kullanım: vite-react.platform.py liste [<ürün>] | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
