#!/usr/bin/env python3
"""astro-site Worker tipleri ve dry-run kapılarını bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  astro-site.tipler.py liste <urun>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
  astro-site.tipler.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: wrangler.jsonc'e değişken eklenir ama worker-configuration.d.ts yenilenmez; wrangler main'i
olmayan dosyaya işaret eder (`wrangler deploy --dry-run`, ağsız; komut kendi derlemesini yapar).
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
astro-tip-kaymasi|npm run tipler:kontrol|^worker-configuration\\.d\\.ts eski \\(wrangler\\.jsonc değişti\\)
astro-dry-run-main-yok|npm run build && npm run kuru|entry-point file at "worker/yok\\.ts" was not found
"""


def satirlar(metin: str) -> list[str]:
    return re.findall(r"[^\n]*\n|[^\n]+", metin)


def oku(yol: str) -> str:
    with open(yol, encoding="utf-8", errors="surrogateescape", newline="") as f:
        return f.read()


def yaz(yol: str, metin: str, mod: str = "w") -> None:
    with open(yol, mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def sed_s(yol: str, eski: str, yeni: str) -> None:
    """sed -i 's/eski/yeni/': her satırda ilk eşleşme (eski düz metindir)."""
    desen = re.compile(re.escape(eski))
    yaz(yol, "".join(desen.sub(lambda _: yeni, s, count=1) for s in satirlar(oku(yol))))


def sed_d(yol: str, eski: str, basta: bool = False) -> None:
    """sed -i '/eski/d': eşleşen satırları siler (eski düz metindir; basta: satır başında)."""
    kalip = ("^" if basta else "") + re.escape(eski)
    yaz(yol, "".join(s for s in satirlar(oku(yol)) if not re.search(kalip, s)))


def sed_1i(yol: str, satir: str) -> None:
    """sed -i '1i satir': boş dosyada GNU sed hiçbir şey eklemez."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def degisti_mi(urun: str) -> bool:
    try:
        cikti = subprocess.run(["git", "-C", urun, "status", "--porcelain"], capture_output=True, check=False)
    except OSError:
        return False
    return cikti.stdout.strip(b"\n") != b""


def secili(urun: str) -> bool:
    yol = Path(urun) / ".copier-answers.yml"
    if not yol.is_file():
        return False
    return "yigin: astro-site" in oku(str(yol)).split("\n")


def liste(urun: str) -> str:
    return LISTE if secili(urun) else ""


class OnKosulYok(Exception):
    """bash'teki `grep -q` ön koşulu: eşleşme yoksa set -e ile çıkış 1."""


def metin_var(yol: str, parca: str) -> None:
    if parca not in oku(yol):
        raise OnKosulYok(yol)


def tip_kaymasi(urun: str) -> None:
    yol = f"{urun}/wrangler.jsonc"
    # wrangler.jsonc'e yeni değişken (tip dosyası yenilenmedi)
    metin_var(yol, '"ENVIRONMENT": "production",')
    sed_s(yol, '"ENVIRONMENT": "production",', '"ENVIRONMENT": "production", "KIR_DEGISKENI": "x",')


def dry_run_main_yok(urun: str) -> None:
    yol = f"{urun}/wrangler.jsonc"
    metin_var(yol, '"main": "worker/index.ts"')
    sed_s(yol, '"main": "worker/index.ts"', '"main": "worker/yok.ts"')


SENARYOLAR: dict[str, Callable[[str], None]] = {
    "astro-tip-kaymasi": tip_kaymasi,
    "astro-dry-run-main-yok": dry_run_main_yok,
}


def uygula(ad: str, urun: str) -> int:
    islev = SENARYOLAR.get(ad)
    if islev is None:
        sys.stderr.write(f"bilinmeyen senaryo: {ad}\n")
        return 1
    try:
        islev(urun)
    except (OSError, OnKosulYok) as hata:
        sys.stderr.write(f"{hata}\n")
        return 1
    if not degisti_mi(urun):
        sys.stderr.write(f"bozma uygulanmadı: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    komut = argv[0] if argv else ""
    if komut == "liste":
        urun = argv[1] if len(argv) > 1 else ""
        if not urun:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        sys.stdout.write(liste(urun))
        return 0
    if komut == "uygula":
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("ad\n")
            return 1
        if len(argv) < 3 or not argv[2]:
            sys.stderr.write("urun\n")
            return 1
        return uygula(argv[1], argv[2])
    sys.stderr.write(f"kullanım: {sys.argv[0]} liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
