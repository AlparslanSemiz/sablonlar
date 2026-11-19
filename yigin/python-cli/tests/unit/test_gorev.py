"""Gorev girisinin testleri: kontrol sirasi, ilk kirmizida durma, bilinmeyen gorev."""

import pytest

from scripts import gorev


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
