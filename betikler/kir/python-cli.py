#!/usr/bin/env python3
"""python-cli (urun) için kapı kırma senaryoları; gorev.py dene çağırır.

  python-cli.py liste                  -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  python-cli.py uygula <ad> <urun>     -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)

Senaryolar: core'a yasak import (sinir), bilişsel karmaşıklık 16 (complexipy), 0 taranan dosya (sinir),
5 parametre (ruff PLR0913), 51 satırlık fonksiyon ve 301 satırlık dosya (scripts/uzunluk.py),
4 iç içe blok (ruff PLR1702), kopya blok (jscpd), eşiğin 500 yapılması (pyproject; check_gates),
yeni noqa (check_gates tabanı), MIMARI.md'de çift süslü açma (mimari_denetim).
"""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

# Gerçek import-linter 0 dosyayı hiç raporlamaz; çıktısı "Analyzed 0 files" olan bir araç taklit edilir.
SAHTE_PATH = 'PATH="$PWD/.kir-sahte:$PWD/.venv/bin:$PATH" .venv/bin/python scripts/sinir.py'

LISTE = (
    r"""yasak-import|uv run python -m scripts.gorev sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1
karmasiklik|uv run python -m scripts.gorev karmasiklik|asiri_karmasik +16 .*FAILED
cok-parametre|uv run python -m scripts.gorev lint|too-many-arguments: Too many arguments.*\(5 > 4\)
uzun-fonksiyon|uv run python -m scripts.gorev uzunluk|UZUNLUK KAPISI KIRMIZI: .*uzun_fonksiyon\(\) 51 satir
uzun-dosya|uv run python -m scripts.gorev uzunluk|UZUNLUK KAPISI KIRMIZI: .*dosya 301 satir
ic-ice-blok|uv run python -m scripts.gorev lint|too-many-nested-blocks: Too many nested blocks
kopya-blok|uv run python -m scripts.gorev kopya|Found [1-9][0-9]* clones
esik-500|uv run python -m scripts.gorev kapi|KAPI UYUMU KIRMIZI
yeni-bastirma|uv run python -m scripts.gorev kapi|noqa bastirma sayisi [0-9]+ > taban
mimari-yer-tutucu|python3 scripts/mimari_denetim.py|MIMARI\.md yer tutucu içeriyor
"""
    + f"sifir-modul|{SAHTE_PATH}|SINIR KAPISI KIRMIZI: taranan dosya sayisi 0\n"
)

IC_ICE = """

def ic_ice(items: list[int]) -> int:
    total = 0
    for item in items:
        if item > 0:
            while total < item:
                try:
                    total += 1
                except OverflowError:
                    break
    return total
"""

KOPYA = """def toplam_ve_ortalama(degerler: list[int]) -> tuple[int, float]:
    toplam = 0
    adet = 0
    for deger in degerler:
        toplam += deger
        adet += 1
    ortalama = toplam / adet if adet else 0.0
    ekstra = toplam * 2 + adet * 3 - len(degerler)
    return ekstra, ortalama
"""

SAHTE_ARAC = (
    '#!/usr/bin/env bash\necho "Analyzed 0 files, 0 dependencies."\necho "Contracts: 0 kept, 0 broken."\n'
)


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
        return f.read()


def sed_degistir(yol: Path, desen: str, yeni: str) -> None:
    """sed -i 's/desen/yeni/': her satırda ilk eşleşme."""
    try:
        satirlar = oku(yol).split("\n")
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None
    rx = re.compile(desen)
    yaz(yol, "\n".join(rx.sub(lambda _: yeni, s, count=1) for s in satirlar))


def satir_var(yol: Path, tam: str) -> bool:
    return tam in oku(yol).split("\n")


def paket_dizini(urun: str) -> Path:
    src = Path(urun) / "src"
    adaylar = list(
        e.name for e in os.scandir(src) if e.is_dir(follow_symlinks=False) and not e.name.endswith(".egg-info")
    ) if src.is_dir() else []
    if not adaylar:
        sys.stderr.write(f"HATA: {urun}/src altında paket yok\n")
        raise SystemExit(1)
    return src / adaylar[0]


def uygula(ad: str, urun: str) -> int:
    paket = paket_dizini(urun)
    notlar = paket / "features/notes/use_cases.py"
    if ad == "yasak-import":
        # Çekirdek sqlite3 import eder: "forbidden" sözleşmesi kırılmalı.
        yaz(paket / "features/notes/core.py", "\nimport sqlite3\n", "a")
    elif ad == "karmasiklik":
        govde = "".join(f"    if x == {i}:\n        return {i}\n" for i in range(1, 17))
        yaz(notlar, "\n\ndef asiri_karmasik(x: int) -> int:\n" + govde + "    return 0\n", "a")
    elif ad == "cok-parametre":
        yaz(
            notlar,
            "\n\ndef cok_parametre(a: int, b: int, c: int, d: int, e: int) -> int:\n    return a + b + c + d + e\n",
            "a",
        )
    elif ad == "uzun-fonksiyon":
        # def satırı dahil tam 51 satır (sınır 50); ifade sayısı ruff PLR0915'i tetiklemez.
        yaz(notlar, "\n\ndef uzun_fonksiyon() -> int:\n" + "    pass\n" * 49 + "    return 0\n", "a")
    elif ad == "uzun-dosya":
        # Tam 301 satır (sınır 300).
        yaz(paket / "uzun_dosya.py", "".join(f"UZUN_{i} = {i}\n" for i in range(1, 302)))
    elif ad == "ic-ice-blok":
        # 4 iç içe blok (sınır 3): for > if > while > try.
        yaz(notlar, IC_ICE, "a")
    elif ad == "kopya-blok":
        # Aynı gövde iki dosyada: jscpd (en az 6 satır ve 60 token) kopya sayar.
        for dosya in ("kopya_a", "kopya_b"):
            yaz(paket / f"{dosya}.py", KOPYA)
    elif ad == "esik-500":
        # Eşik pyproject'te 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
        yol = Path(urun) / "pyproject.toml"
        sed_degistir(yol, r"^max-args = .*", "max-args = 500")
        return 0 if satir_var(yol, "max-args = 500") else 1
    elif ad == "yeni-bastirma":
        yaz(paket / "kir_bastirma.py", "KIR_BASTIRMA = 1  # noqa: E501\n")
    elif ad == "mimari-yer-tutucu":
        yaz(Path(urun) / "docs/MIMARI.md", "\n{" + "{ x }}\n", "a")
    elif ad == "sifir-modul":
        sahte = Path(urun) / ".kir-sahte"
        sahte.mkdir(parents=True, exist_ok=True)
        arac = sahte / "lint-imports"
        yaz(arac, SAHTE_ARAC)
        maske = os.umask(0)
        os.umask(maske)
        arac.chmod(arac.stat().st_mode | (0o111 & ~maske))
    else:
        sys.stderr.write(f"HATA: bilinmeyen senaryo: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <urun>\n")
            return 2
        try:
            return uygula(argv[1], argv[2])
        except OSError as hata:
            sys.stderr.write(f"HATA: {hata}\n")
            return 1
    sys.stderr.write("kullanım: python-cli.py liste | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
