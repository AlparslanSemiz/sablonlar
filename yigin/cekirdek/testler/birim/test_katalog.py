"""Katalog dogrulamasi: gecerli yesil; testsiz adim, dongu, eksik alan, tanimsiz bagimli kirmizi."""

from pathlib import Path

import pytest

from betikler import katalog

KOK = Path(__file__).resolve().parents[2]


def adim(ad: str, **ek: object) -> dict[str, object]:
    temel: dict[str, object] = {
        "ad": ad, "amac": "a", "girdi": "g", "cikti": "c", "bagimli": [],
        "test": "t.py", "belge": "b.md", "kalite_olcusu": "k",
    }  # fmt: skip
    return {**temel, **ek}


@pytest.fixture
def kok(tmp_path: Path) -> Path:
    (tmp_path / "t.py").write_text("def test_x() -> None: ...\n")
    (tmp_path / "b.md").write_text("belge\n")
    return tmp_path


def test_gercek_katalog_gecerli_ve_selam_var() -> None:
    adimlar = katalog.yukle(KOK)
    assert katalog.dogrula(adimlar, KOK) == []
    assert "selam" in [a["ad"] for a in adimlar]


def test_gecerli_katalog_yesil(kok: Path) -> None:
    assert katalog.dogrula([adim("a"), adim("b", bagimli=["a"])], kok) == []


def test_testsiz_adim_kirmizi(kok: Path) -> None:
    hatalar = katalog.dogrula([adim("a", test="")], kok)
    assert any("alan eksik" in h and "test" in h for h in hatalar)


def test_olmayan_test_dosyasi_ve_islevi_kirmizi(kok: Path) -> None:
    assert any("test dosyasi yok" in h for h in katalog.dogrula([adim("a", test="yok.py")], kok))
    assert any(
        "test islevi yok" in h for h in katalog.dogrula([adim("a", test="t.py::test_y")], kok)
    )
    assert katalog.dogrula([adim("a", test="t.py::test_x")], kok) == []


def test_bagimlilik_dongusu_kirmizi(kok: Path) -> None:
    hatalar = katalog.dogrula([adim("a", bagimli=["b"]), adim("b", bagimli=["a"])], kok)
    assert any("dongu" in h for h in hatalar)


def test_kendine_bagimlilik_ve_tanimsiz_bagimli_kirmizi(kok: Path) -> None:
    assert any("dongu" in h for h in katalog.dogrula([adim("a", bagimli=["a"])], kok))
    assert any("tanimsiz" in h for h in katalog.dogrula([adim("a", bagimli=["z"])], kok))


def test_girdi_cikti_tanimsiz_ve_tekrarli_ad_kirmizi(kok: Path) -> None:
    hatalar = katalog.dogrula([adim("a", girdi=""), adim("a", cikti=" ")], kok)
    assert sum("alan eksik" in h for h in hatalar) == 2
    assert any("tekil" in h for h in hatalar)


def test_bos_katalog_kirmizi(kok: Path) -> None:
    assert katalog.dogrula([], kok)


def test_adim_gosterimi_katalog_satiri_ve_iz_kaydi() -> None:
    metin = katalog.adim_metni("selam", KOK)
    assert metin is not None
    assert "amac:" in metin
    assert "son iz kayitlari:" in metin
    assert katalog.adim_metni("yok", KOK) is None


def test_main_kodlari(kok: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert katalog.main(["katalog"], KOK) == 0
    assert katalog.main(["adim", "yok"], KOK) == 1
    assert katalog.main(["x"], KOK) == 2
    capsys.readouterr()


def test_son_kayitlar_adim_adina_gore_suzer(tmp_path: Path) -> None:
    kosular = tmp_path / ".iz" / "kosular"
    kosular.mkdir(parents=True)
    satirlar = [
        '{"ad": "lint", "baslangic": "1", "sonuc": "tamam", "sure_ms": 5}',
        '{"ad": "kapi", "baslangic": "2", "sonuc": "hata", "sure_ms": 7,'
        ' "nitelikler": {"adim": "a"}}',
    ]
    (kosular / "k1.jsonl").write_text("\n".join(satirlar) + "\n")
    bulunan = katalog.son_kayitlar("a", tmp_path / ".iz")
    assert [k["sonuc"] for k in bulunan] == ["hata"]
