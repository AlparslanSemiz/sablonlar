#!/usr/bin/env python3
"""python-cli `llm` profili için kapı kırma senaryoları (kir eklentisi); gorev.py dene çağırır.

  python-cli.llm.py liste <urun>        -> profil seçili değilse boş; seçiliyse ad|kapı komutu|regex satırları
  python-cli.llm.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)

Senaryolar: bütçe kesicinin istek tavanı denetimi kapatılır (test), çekirdeğe yasak import (sinir),
eval setinin beklenenleri bozulur (eval, eşik altı).
"""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

LISTE = r"""llm-butce-kesici|uv run python -m scripts.gorev test|FAILED tests/unit/test_llm_.*butce
llm-yasak-import|uv run python -m scripts.gorev sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1
llm-eval-esik|uv run python -m scripts.gorev eval|LLM EVAL KIRMIZI: dogruluk %[0-9]+ < esik %[0-9]+
"""


def profil_secili(urun: str, profil: str) -> bool:
    """.copier-answers.yml `profiller` alanında profil var mı (akış ya da blok; eski awk ile aynı)."""
    cevap = Path(urun) / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    akis = re.compile(r"^profiller: *\[")
    ayrac = re.compile(r"[\[ ,]" + re.escape(profil) + "[],]")
    bulundu = False
    blok = False
    with cevap.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
        satirlar = f.read().split("\n")
    for satir in satirlar:
        if akis.match(satir):
            if ayrac.search(satir):
                bulundu = True
            blok = False
            continue
        if satir.startswith("profiller:"):
            blok = True
            continue
        if satir and satir[0] not in "- ":
            blok = False
        if blok and satir == "- " + profil:
            bulundu = True
    return bulundu


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def sed_degistir(yol: Path, desen: str, yeni: str) -> None:
    """sed -i 's/desen/yeni/': her satırda ilk eşleşme."""
    try:
        with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
            satirlar = f.read().split("\n")
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None
    rx = re.compile(desen)
    yaz(yol, "\n".join(rx.sub(lambda _: yeni, s, count=1) for s in satirlar))


def ara(yol: Path, desen: str) -> bool:
    with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
        return any(re.search(desen, s) for s in f.read().split("\n"))


def paket_dizini(urun: str) -> str:
    src = Path(urun) / "src"
    if not src.is_dir():
        return ""
    adaylar = list(
        e.name for e in os.scandir(src) if e.is_dir(follow_symlinks=False) and not e.name.endswith(".egg-info")
    )
    return f"{src}/{adaylar[0]}" if adaylar else ""


def uygula(ad: str, urun: str) -> int:
    cekirdek = Path(f"{paket_dizini(urun)}/features/llm/core.py")
    if ad == "llm-butce-kesici":
        # İstek tavanı denetimi devre dışı: kesici artık sayacı yok sayar.
        sed_degistir(
            cekirdek,
            r"^    if kullanim.istek >= butce.istek_gunluk:$",
            "    if False and kullanim.istek >= butce.istek_gunluk:",
        )
        return 0 if ara(cekirdek, "if False and kullanim.istek") else 1
    if ad == "llm-yasak-import":
        yaz(cekirdek, "\nimport urllib.request\n", "a")
    elif ad == "llm-eval-esik":
        # Beklenen kelimeler metinde olmayanlarla değişir: doğruluk %0.
        ozet = Path(urun) / "evals/llm/ozet.jsonl"
        sed_degistir(ozet, r'"beklenen": \[[^\]]*\]', '"beklenen": ["bulunmayan-kelime"]')
        return 0 if ara(ozet, "bulunmayan-kelime") else 1
    else:
        sys.stderr.write(f"HATA: bilinmeyen senaryo: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        urun = argv[1] if len(argv) > 1 and argv[1] else "."
        if profil_secili(urun, "llm"):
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
    sys.stderr.write("kullanım: python-cli.llm.py liste [<urun>] | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
