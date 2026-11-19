#!/usr/bin/env python3
"""astro-site mimari kuralları (.dependency-cruiser.cjs: kural 8, çözülemeyen modül, döngü) bilerek kırar.

(gorev.py dene çağırır; yalnız urun seviyesi). Regex her zaman kural adıdır. no-orphans bu yığında uyarı
düzeyindedir (docs/adr/0006): kapıyı kırmaz, bu yüzden senaryosu yoktur; sinir.test.mjs uyarı listelemesini sınar.

  astro-site.mimari.py liste <ürün>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
  astro-site.mimari.py uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
mimari-adaptor-baglama|npm run sinir|adaptor-yalniz-baglama-noktasindan: worker/guvenlik\\.ts
mimari-cozulemeyen-modul|npm run sinir|cozulemeyen-modul-yok: worker/kir\\.ts
mimari-dongu-modul|npm run sinir|dongu-yok: worker/kir-
mimari-dongu-klasor|npm run sinir|dongu-yok-klasor: worker/(core|iletisim) -> worker/(core|iletisim)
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


def adaptor_baglama(urun: str) -> None:
    # worker/guvenlik.ts (uç dosyası değil) adaptörü import eder: yalnız index.ts ve uçlar bağlayabilir (kural 8).
    sed_1i(f"{urun}/worker/guvenlik.ts", 'import "./iletisim/adaptorler";')


def dongu_modul(urun: str) -> None:
    yaz(f"{urun}/worker/kir-a.ts", 'import "./kir-b";\n')
    yaz(f"{urun}/worker/kir-b.ts", 'import "./kir-a";\n')


def dongu_klasor(urun: str) -> None:
    # core -> iletisim -> core: modül döngüsü yok, klasörler arası döngü var.
    yaz(
        f"{urun}/worker/iletisim/kir-b.ts",
        'import { jsonYanit } from "../core/yanit";\n\nexport const kirB = jsonYanit;\n',
    )
    yaz(f"{urun}/worker/core/kir-a.ts", 'import { kirB } from "../iletisim/kir-b";\n\nexport const kirA = kirB;\n')


SENARYOLAR: dict[str, Callable[[str], None]] = {
    "mimari-adaptor-baglama": adaptor_baglama,
    "mimari-cozulemeyen-modul": lambda u: yaz(f"{u}/worker/kir.ts", 'import "./yok-boyle-bir-dosya";\n'),
    "mimari-dongu-modul": dongu_modul,
    "mimari-dongu-klasor": dongu_klasor,
}


def uygula(ad: str, urun: str) -> int:
    if not Path(f"{urun}/worker/guvenlik.ts").is_file():
        sys.stderr.write(f"worker/guvenlik.ts yok: {urun}\n")
        return 1
    islev = SENARYOLAR.get(ad)
    if islev is None:
        sys.stderr.write(f"bilinmeyen senaryo: {ad}\n")
        return 1
    try:
        islev(urun)
    except OSError as hata:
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
