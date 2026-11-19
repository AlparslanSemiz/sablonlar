"""Gorev girisinin testleri: kontrol sirasi, ilk kirmizida durma, bilinmeyen gorev, iz kaydi."""

import json
from pathlib import Path

import pytest

from scripts import gorev


@pytest.fixture(autouse=True)
def ayri_iz(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Path:
    """Testler gercek .iz/ gunlugune ve dis kosunun IZ_KOSU'suna yazmaz."""
    monkeypatch.setenv("IZ_DIZIN", str(tmp_path / ".iz"))
    monkeypatch.delenv("IZ_KOSU", raising=False)
    return tmp_path / ".iz"


def iz_kayitlari(kok: Path) -> list[tuple[str, str]]:
    kayitlar: list[tuple[str, str]] = []
    for dosya in sorted((kok / "kosular").glob("*.jsonl")):
        for satir in dosya.read_text(encoding="utf-8").splitlines():
            kayit = json.loads(satir)
            kayitlar.append((kayit["ad"], kayit["sonuc"]))
    return kayitlar


def test_kontrol_kapilari_tanimli_gorevlerdir() -> None:
    assert set(gorev.KONTROL) <= set(gorev.GOREVLER)
    assert all(gorev.GOREVLER[ad] for ad in gorev.GOREVLER)


def test_kontrol_kapilari_sirayla_kosar(monkeypatch: pytest.MonkeyPatch) -> None:
    kosulan: list[str] = []

    def sahte(komut: str) -> int:
        kosulan.append(komut)
        return 0

    monkeypatch.setattr(gorev, "calistir_komut", sahte)
    assert gorev.main(["kontrol"]) == 0
    beklenen = [komut for ad in gorev.KONTROL for komut in gorev.GOREVLER[ad]]
    assert kosulan == beklenen


def test_ilk_kirmizida_durur(monkeypatch: pytest.MonkeyPatch) -> None:
    kosulan: list[str] = []

    def sahte(komut: str) -> int:
        kosulan.append(komut)
        return 3

    monkeypatch.setattr(gorev, "calistir_komut", sahte)
    assert gorev.main(["lint"]) == 3
    assert len(kosulan) == 1


def test_bilinmeyen_gorev_kullanim_yazar(capsys: pytest.CaptureFixture[str]) -> None:
    assert gorev.main(["yok"]) == 2
    assert "kullanim" in capsys.readouterr().err


def test_arac_bulunamazsa_127(capsys: pytest.CaptureFixture[str]) -> None:
    assert gorev.calistir_komut("bu-arac-yok-xyz --x") == 127
    assert "bulunamadi" in capsys.readouterr().err


def yesil(_komut: str) -> int:
    return 0


def kirmizi(_komut: str) -> int:
    return 5


def test_kontrol_her_kapiyi_iz_gunlugune_yazar(
    monkeypatch: pytest.MonkeyPatch, ayri_iz: Path
) -> None:
    monkeypatch.setattr(gorev, "calistir_komut", yesil)
    assert gorev.main(["kontrol"]) == 0
    assert iz_kayitlari(ayri_iz) == [(ad, "tamam") for ad in gorev.KONTROL]


def test_kirmizi_kapi_izde_hata_olarak_kalir(
    monkeypatch: pytest.MonkeyPatch, ayri_iz: Path
) -> None:
    monkeypatch.setattr(gorev, "calistir_komut", kirmizi)
    assert gorev.main(["kontrol"]) == 5
    assert iz_kayitlari(ayri_iz) == [(gorev.KONTROL[0], "hata")]
