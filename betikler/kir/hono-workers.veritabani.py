#!/usr/bin/env python3
"""hono-workers `veritabani` profilinin kapılarını bilerek kırar (gorev.py dene çağırır; urun seviyesi).

Senaryolar: göç dosyası yazmadan sema.ts'e sütun eklemek (test), uygulanmış göçü değiştirmek
(goc), geri alma göçü eklemek (goc), şemaya uymayan tohum verisi (test).
"""

import re
import sys
from collections.abc import Callable, Mapping
from pathlib import Path


def profil_secili(urun: Path, profil: str) -> bool:
    """Ürünün .copier-answers.yml dosyasında `profiller` listesinde profil var mı (blok ya da akış)."""
    cevap = urun / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    metin = cevap.read_text(encoding="utf-8")
    akis = re.search(r"^profiller: *\[([^\]]*)\]", metin, re.M)
    if akis:
        return profil in [p.strip().strip("'\"") for p in akis.group(1).split(",")]
    blok = re.search(r"^profiller: *\n((?:[ \t]*- .*\n?)*)", metin, re.M)
    return bool(blok) and profil in re.findall(r"- *['\"]?([\w-]+)", blok.group(1))


def degistir(yol: Path, eski: str, yeni: str) -> None:
    """Metni bir kez değiştirir; bulunamazsa hata (sessiz yeşil yok)."""
    metin = yol.read_text(encoding="utf-8")
    if eski not in metin:
        raise SystemExit(f"bozma uygulanamadı, metin yok: {yol}: {eski!r}")
    yol.write_text(metin.replace(eski, yeni, 1), encoding="utf-8")


def ana(profil: str, satirlar: list[str], bozmalar: Mapping[str, Callable[[Path], None]]) -> int:
    argv = sys.argv[1:]
    if len(argv) == 2 and argv[0] == "liste":
        if profil_secili(Path(argv[1]), profil):
            print("\n".join(satirlar))
        return 0
    if len(argv) == 3 and argv[0] == "uygula":
        if argv[1] not in bozmalar:
            print(f"bilinmeyen kapı: {argv[1]}", file=sys.stderr)
            return 2
        bozmalar[argv[1]](Path(argv[2]))
        return 0
    print("kullanım: liste <urun> | uygula <ad> <urun>", file=sys.stderr)
    return 2

SATIRLAR = [
    "veritabani-gocsuz-sema|npm run test|GÖÇ KAPISI: links sema.ts ile göçler ayrıştı",
    "veritabani-goc-degisti|npm run goc|GOC KAPISI KIRMIZI: migrations/0001_create_links.sql: uygulanmis goc degistirilemez",
    "veritabani-geri-goc|npm run goc|GOC KAPISI KIRMIZI: 0004_links_down.sql: geri alma gocu yazilmaz",
    "veritabani-tohum|npm run test|FAIL .*src/db/sema.test.ts > tohum verisi",
]


def gocsuz_sema(urun: Path) -> None:
    degistir(urun / "src/db/sema.ts", '    url: text("url").notNull(),\n', '    url: text("url").notNull(),\n    baslik: text("baslik"),\n')


def goc_degisti(urun: Path) -> None:
    with (urun / "migrations/0001_create_links.sql").open("a", encoding="utf-8") as f:
        f.write("CREATE INDEX links_url_idx ON links (url);\n")


def geri_goc(urun: Path) -> None:
    (urun / "migrations/0004_links_down.sql").write_text("DROP TABLE links;\n", encoding="utf-8")


def tohum(urun: Path) -> None:
    degistir(urun / "tohum/tohum.sql", "(id, code, url, created_at)", "(id, code, url, baslik, created_at)")


if __name__ == "__main__":
    sys.exit(ana("veritabani", SATIRLAR, {
        "veritabani-gocsuz-sema": gocsuz_sema,
        "veritabani-goc-degisti": goc_degisti,
        "veritabani-geri-goc": geri_goc,
        "veritabani-tohum": tohum,
    }))  # fmt: skip
