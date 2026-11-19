"""Gorev betiklerinin birim testleri (Godot gerektirmez)."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from scripts import gd_olcum, gorev, kapi
from scripts import godot as gd

KOK = Path(__file__).resolve().parents[2]


def test_oyun_surumu_project_godot_tek_kaynak() -> None:
    surum = gd.oyun_surumu(KOK / "project.godot")
    assert gd.SEMVER_RE.match(surum)
    assert not re.search(r'_version="[^"]+"', (KOK / "export_presets.cfg").read_text(encoding="utf-8"))


def test_butler_komutlari_iki_kanal_ve_surum() -> None:
    komutlar = gd.butler_komutlari("ornek/oyun", "1.2.3")
    assert komutlar == [
        ["butler", "push", "build/linux", "ornek/oyun:linux", "--userversion", "1.2.3"],
        ["butler", "push", "build/windows", "ornek/oyun:windows", "--userversion", "1.2.3"],
    ]


@pytest.mark.parametrize(("hedef", "surum"), [("‹itch-kullanici›/oyun", "1.0.0"), ("a/b", "1.0")])
def test_butler_yer_tutucu_ve_bozuk_surum_reddedilir(hedef: str, surum: str) -> None:
    with pytest.raises(gd.GodotHatasi):
        gd.butler_komutlari(hedef, surum)


def test_yayinla_onaysiz_kosmaz(monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]) -> None:
    kosulan: list[object] = []
    monkeypatch.setattr(gorev, "ITCH_HEDEF", "ornek/oyun")
    monkeypatch.setattr(gorev.subprocess, "run", lambda *a, **k: kosulan.append(a))
    monkeypatch.chdir(KOK)
    assert gorev.gorev_yayinla([]) == 0
    assert kosulan == []
    assert "KOSMADI" in capsys.readouterr().out


def test_godot_yoksa_atla_yalniz_acik_mesajla(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(gd, "godot_bul", lambda: None)
    monkeypatch.delenv("GODOT_YOKSA_ATLA", raising=False)
    assert gorev.godot_gerekli("test") == 127
    monkeypatch.setenv("GODOT_YOKSA_ATLA", "1")
    assert gorev.godot_gerekli("test") == 0
    assert "atlandi: godot yok (test" in capsys.readouterr().out


def test_ana_surum() -> None:
    assert gd.ana_surum("4.7.2.stable.official.ed1daf0bf") == "4.7"


def test_ozet_dogrula() -> None:
    gd.ozet_dogrula(b"a", "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb", "sha256")
    with pytest.raises(gd.GodotHatasi):
        gd.ozet_dogrula(b"b", "00", "sha256")


def test_olcum_uzunluk_derinlik(tmp_path: Path) -> None:
    esik = gd_olcum.Esikler(fonksiyon=3, ic_ice=1, karmasiklik=10)
    govde = "func f() -> void:\n\tif a:\n\t\tif b:\n\t\t\tpass\n\tpass\n"
    [(ad, satir, satirlar)] = gd_olcum.fonksiyonlar(govde)
    assert (ad, satir, len(satirlar)) == ("f", 1, 4)
    assert gd_olcum.derinlik(satirlar) == 2
    yol = tmp_path / "olcum_ornek.gd"
    yol.write_text(govde, encoding="utf-8")
    hatalar = gd_olcum.dosya_olc(yol, esik)
    assert any("5 satir > 3" in h for h in hatalar)
    assert any("ic ice blok 2 > 1" in h for h in hatalar)


def test_kapi_sablon_yesil() -> None:
    assert kapi.denetle(KOK) == []


def test_kapi_gevsetme_ve_tip_kapatma_kirmizi(tmp_path: Path) -> None:
    for ad in ("gdlintrc", "project.godot", "export_presets.cfg", ".kapi-esikler.toml"):
        (tmp_path / ad).write_text((KOK / ad).read_text(encoding="utf-8"), encoding="utf-8")
    lint = tmp_path / "gdlintrc"
    lint.write_text(re.sub(r"max-file-lines: \d+", "max-file-lines: 5000", lint.read_text()), encoding="utf-8")
    proje = tmp_path / "project.godot"
    proje.write_text(proje.read_text().replace("untyped_declaration=2", "untyped_declaration=0"), encoding="utf-8")
    hatalar = kapi.denetle(tmp_path)
    assert any("max-file-lines 5000" in h for h in hatalar)
    assert any("statik tip" in h for h in hatalar)
