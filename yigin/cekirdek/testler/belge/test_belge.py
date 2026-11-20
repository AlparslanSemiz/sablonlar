"""Belge testleri: anilan her komut ve yol gercekten var."""

import re
from pathlib import Path

import pytest

from betikler import belge, gorev

KOK = Path(__file__).resolve().parents[2]
BELGELER = [KOK / yol for yol in gorev.BELGELER]
GOREV_KOMUT = re.compile(r"`gorev\.py ([a-z][a-z-]*)")
YOL = re.compile(r"`((?:betikler|kayit|docs|testler|iz|src)/[\w./-]+)`")


@pytest.mark.parametrize("belge_yolu", BELGELER, ids=lambda p: p.name)
def test_anilan_gorev_komutlari_var(belge_yolu: Path) -> None:
    anilan = set(GOREV_KOMUT.findall(belge_yolu.read_text(encoding="utf-8")))
    assert anilan <= set(gorev.hedefler()), anilan - set(gorev.hedefler())


@pytest.mark.parametrize("belge_yolu", BELGELER, ids=lambda p: p.name)
def test_anilan_yollar_var(belge_yolu: Path) -> None:
    yollar = set(YOL.findall(belge_yolu.read_text(encoding="utf-8")))
    yok = {y for y in yollar if "<" not in y and not (KOK / y.rstrip("/")).exists()}
    assert not yok, yok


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
