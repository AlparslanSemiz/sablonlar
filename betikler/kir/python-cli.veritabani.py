#!/usr/bin/env python3
"""python-cli `veritabani` profilinin kapılarını bilerek kırar (gorev.py dene çağırır; urun seviyesi).

Senaryolar: göç yazmadan sema.py'ye sütun (alembic check, test), uygulanmış göçü değiştirmek
(goc), downgrade yazmak (ileri-only, test), çekirdekten SQLAlchemy import'u (sinir).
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

T = "uv run python -m scripts.gorev"
SATIRLAR = [
    f"veritabani-gocsuz-sema|{T} test|FAILED tests/integration/test_veritabani.py::test_goc_kapisi_sema_ile_gocler_esit",
    f"veritabani-goc-degisti|{T} goc|GOC KAPISI KIRMIZI: src/.*/0001_create_notes.py: uygulanmis goc degistirilemez",
    f"veritabani-downgrade|{T} test|FAILED tests/integration/test_veritabani.py::test_gocler_ileri_only_downgrade_yok",
    f"veritabani-cekirdek-orm|{T} sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1",
]
SUTUN = "    created_at: Mapped[str] = mapped_column(String, nullable=False)\n"
YUKARI = '    raise NotImplementedError("ileri-only goc: geri alma yok")\n'


def paket(urun: Path) -> Path:
    return next(p for p in sorted((urun / "src").iterdir()) if p.is_dir() and not p.name.endswith(".egg-info"))


def goc(urun: Path) -> Path:
    return paket(urun) / "db/migrations/versions/0001_create_notes.py"


def gocsuz_sema(urun: Path) -> None:
    degistir(paket(urun) / "db/sema.py", SUTUN, SUTUN + "    baslik: Mapped[str | None] = mapped_column(String)\n")


def goc_degisti(urun: Path) -> None:
    degistir(goc(urun), 'unique=False)\n', 'unique=False)\n    op.create_index("idx_notes_text", "notes", ["text"])\n')


def downgrade(urun: Path) -> None:
    degistir(goc(urun), YUKARI, '    op.drop_table("notes")\n')


def cekirdek_orm(urun: Path) -> None:
    with (paket(urun) / "features/notes/core.py").open("a", encoding="utf-8") as f:
        f.write("\nimport sqlalchemy\n")


if __name__ == "__main__":
    sys.exit(ana("veritabani", SATIRLAR, {
        "veritabani-gocsuz-sema": gocsuz_sema,
        "veritabani-goc-degisti": goc_degisti,
        "veritabani-downgrade": downgrade,
        "veritabani-cekirdek-orm": cekirdek_orm,
    }))  # fmt: skip
