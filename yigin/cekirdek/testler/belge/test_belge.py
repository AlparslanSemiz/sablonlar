"""Belge testleri: anilan her komut ve yol gercekten var."""

import re
from pathlib import Path
from urllib.parse import unquote

import pytest

from betikler import belge, gorev

KOK = Path(__file__).resolve().parents[2]
BELGELER = [KOK / "README.md", *sorted((KOK / "docs" / "rehber").glob("*.md"))]
GOREV_KOMUT = re.compile(r"gorev\.py ([a-z][a-z-]*)")  # `gorev.py x`, `uv run gorev.py x`, ...
YOL = re.compile(r"`((?:betikler|kayit|docs|testler|iz|src)/[\w./-]+)`")
KOD_BLOGU = re.compile(r"^(```|~~~).*?^\1", re.MULTILINE | re.DOTALL)
SATIR_ICI = re.compile(r"\[[^\]]*\]\(\s*(<[^>]*>|[^)\s]*)[^)]*\)")
REFERANS = re.compile(r"^ {0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)", re.MULTILINE)
SEMA = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")


def baglanti_yollari(metin: str) -> set[str]:
    """Kod blogu disindaki yerel baglanti hedefleri (sorgu, ankraj, dis sema atilir)."""
    metin = KOD_BLOGU.sub("", metin)
    yollar = set()
    for ham in SATIR_ICI.findall(metin) + REFERANS.findall(metin):
        hedef = unquote(ham.strip("<>").split("#")[0].split("?")[0])
        if hedef and not SEMA.match(hedef):
            yollar.add(hedef)
    return yollar


def anilan_komutlar(metin: str) -> set[str]:
    return set(GOREV_KOMUT.findall(metin))


def eksik_yollar(metin: str, belge_dizini: Path, kok: Path = KOK) -> set[str]:
    """Kod yollari (kokten) ve markdown baglantilari (belgeye gore) icinde olmayanlar."""
    yok = {y for y in YOL.findall(metin) if "<" not in y and not (kok / y.rstrip("/")).exists()}
    return yok | {b for b in baglanti_yollari(metin) if not (belge_dizini / b).exists()}


def test_belgeler_rehber_dosyalarini_kapsar() -> None:
    assert KOK / "docs" / "rehber" / "yeni-adim.md" in BELGELER


@pytest.mark.parametrize("belge_yolu", BELGELER, ids=lambda p: p.name)
def test_anilan_gorev_komutlari_var(belge_yolu: Path) -> None:
    anilan = anilan_komutlar(belge_yolu.read_text(encoding="utf-8"))
    assert anilan <= set(gorev.hedefler()), anilan - set(gorev.hedefler())


@pytest.mark.parametrize("belge_yolu", BELGELER, ids=lambda p: p.name)
def test_anilan_yollar_ve_baglantilar_var(belge_yolu: Path) -> None:
    metin = belge_yolu.read_text(encoding="utf-8")
    assert not eksik_yollar(metin, belge_yolu.parent)


def test_olmayan_komut_yakalanir() -> None:
    metin = "`uv run gorev.py yok-boyle` ve `python betikler/gorev.py kur`"
    assert anilan_komutlar(metin) - set(gorev.hedefler()) == {"yok-boyle"}


def test_olmayan_yol_ve_baglanti_yakalanir() -> None:
    metin = "`betikler/yok.py` [x](../yok.md) [y](https://example.invalid/a) [z](yeni-adim.md#a)"
    yok = eksik_yollar(metin, KOK / "docs" / "rehber")
    assert yok == {"betikler/yok.py", "../yok.md"}


def test_her_gorev_hedefinin_aciklamasi_var() -> None:
    assert set(gorev.hedefler()) == set(gorev.ACIKLAMA)


def test_komut_listesi_gorev_ve_cli_komutlarini_icerir() -> None:
    metin = belge.komut_listesi()
    assert all(f"`gorev.py {ad}`" in metin for ad in gorev.hedefler())
    assert all(
        f"` {ad}`" in metin.replace("`python -m ", "` ") or ad in metin
        for ad in belge.cli_alt_komutlari()
    )
    assert "selamla" in belge.cli_alt_komutlari()


def test_baglanti_bicimleri(tmp_path: Path) -> None:
    (tmp_path / "bir iki.md").write_text("x")
    metin = (
        "[a](bir%20iki.md) [b](<bir iki.md>) [c](bir%20iki.md?x=1) [d](ftp://h/x) [e](#ank)\n"
        "[r]: bir%20iki.md\n[s]: <yok yer.md>\n"
        "```md\n[kod](yok-kod.md)\n```\n"
    )
    assert eksik_yollar(metin, tmp_path) == {"yok yer.md"}


def test_inline_baslikli_baglanti() -> None:
    assert baglanti_yollari('[a](x.md "baslik")') == {"x.md"}
