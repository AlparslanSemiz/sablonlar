#!/usr/bin/env python3
"""hono-workers llm profilinin kapılarını bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

Senaryolar: bütçe kesicinin kaldırılması (test), eval setinin bozulması (eval eşiği), çıktı şemasının
gevşetilmesi (test), core'dan sağlayıcı/ağ adaptörü import'u (sinir).

  hono-workers.llm.py liste <urun>        -> profil seçili değilse boş; seçiliyse ad|komut|regex satırları
  hono-workers.llm.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Callable
from pathlib import Path

PROFIL = "llm"

LISTE = r"""llm-butce-kesici|npm run test|bütçe kesici: günlük istek tavanı dolunca sağlayıcıya gidilmez
llm-eval-esigi|npm run eval|LLM eval doğruluğu %[0-9]+ < eşik %[0-9]+
llm-sema|npm run test|şemaya uymayan çıktı reddedilir
llm-core-ag|npm run sinir|cekirdek-ag-adaptorlerini-import-etmez
"""


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", newline="") as f:
        return f.read()


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", newline="") as f:
        f.write(metin)


def sed_degistir(yol: Path, eski: str, yeni: str) -> None:
    """`grep -q eski` ardından `sed -i s/eski/yeni/`: her satırda ilk eşleşme değişir; yoksa exit 1."""
    metin = oku(yol)
    if eski not in metin:
        raise SystemExit(1)
    yaz(yol, "".join(s.replace(eski, yeni, 1) for s in metin.splitlines(keepends=True)))


def sed_basa(yol: Path, satir: str) -> None:
    """`sed -i '1i satir'`: boş dosyada GNU sed hiçbir şey yapmaz."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def secili(urun: Path) -> bool:
    """awk: `profiller:` bloğunda `^ *- PROFIL$` satırı var mı (akış biçimi eşleşmez)."""
    cevap = urun / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    blok = False
    bulundu = False
    for satir in oku(cevap).split("\n"):
        if satir.startswith("profiller:"):
            blok = True
            continue
        if re.match(r"[A-Za-z_]", satir):
            blok = False
        if blok and re.fullmatch(r" *- " + re.escape(PROFIL), satir):
            bulundu = True
    return bulundu


def dizin_bul(urun: Path) -> Path:
    dizin = urun / "src/features/llm"
    if not dizin.is_dir():
        sys.stderr.write(f"llm dizini yok: {dizin}\n")
        raise SystemExit(1)
    return dizin


def butce_kesici(urun: Path, dizin: Path) -> None:
    # Rezervasyon reddi yok sayılır: tavan aşılsa da sağlayıcıya gidilir.
    sed_degistir(dizin / "use-cases.ts", "if (!ayrildi) return err(", "if (false) return err(")


def eval_esigi(urun: Path, dizin: Path) -> None:
    # Beklenen etiketler imkânsız yapılır: doğruluk %0'a düşer.
    yol = urun / "evals/ozet.jsonl"
    with yol.open(encoding="utf-8") as f:
        satirlar = [json.loads(s) for s in f if s.strip()]
    for k in satirlar:
        k["beklenen"]["etiketler"] = ["olmayan-etiket"]
    with yol.open("w", encoding="utf-8") as f:
        for k in satirlar:
            f.write(json.dumps(k, ensure_ascii=False) + "\n")


def sema(urun: Path, dizin: Path) -> None:
    # Şema her şeyi kabul eder: bozuk çıktı geçer.
    sed_degistir(dizin / "sema.ts", "ozetSemasi.safeParse(ham)", "z.any().safeParse(ham)")


def core_ag(urun: Path, dizin: Path) -> None:
    sed_basa(dizin / "core.ts", 'import "./saglayici-http";')


SENARYOLAR: dict[str, Callable[[Path, Path], None]] = {
    "llm-butce-kesici": butce_kesici,
    "llm-eval-esigi": eval_esigi,
    "llm-sema": sema,
    "llm-core-ag": core_ag,
}


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        if secili(Path(argv[1])):
            sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        urun = Path(argv[2])
        dizin = dizin_bul(urun)
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen kapı: {argv[1]}\n")
            return 2
        islev(urun, dizin)
        return 0
    sys.stderr.write("kullanım: hono-workers.llm.py liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
