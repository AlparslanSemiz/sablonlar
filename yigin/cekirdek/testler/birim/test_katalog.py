"""Katalog dogrulamasi: gecerli yesil; testsiz adim, dongu, eksik alan, tanimsiz bagimli kirmizi."""

from pathlib import Path

import pytest

from betikler import katalog

KOK = Path(__file__).resolve().parents[2]


def adim(ad: str, **ek: object) -> dict[str, object]:
    temel: dict[str, object] = {
        "ad": ad, "amac": "a", "girdi": "g", "cikti": "c", "bagimli": [],
        "test": "testler/test_t.py", "belge": "b.md", "kalite_olcusu": "k",
    }  # fmt: skip
    return {**temel, **ek}


@pytest.fixture
def kok(tmp_path: Path) -> Path:
    (tmp_path / "testler").mkdir()
    (tmp_path / "testler" / "test_t.py").write_text(
        "# def test_hayalet(): ...\ndef test_x() -> None: ...\n"
        "class T:\n    def test_m(self): ...\n"
    )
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
    assert any(
        "test dosyasi yok" in h
        for h in katalog.dogrula([adim("a", test="testler/test_yok.py")], kok)
    )
    assert any(
        "test islevi yok" in h
        for h in katalog.dogrula([adim("a", test="testler/test_t.py::test_y")], kok)
    )
    assert katalog.dogrula([adim("a", test="testler/test_t.py::test_x")], kok) == []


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


def test_test_alani_testler_altinda_test_dosyasi_olmali(kok: Path) -> None:
    for yol in ("b.md", "t.py", "testler/yardimci.py"):
        hatalar = katalog.dogrula([adim("a", test=yol)], kok)
        assert any("test_*.py olmali" in h for h in hatalar), yol


def test_testsiz_test_dosyasi_kirmizi(kok: Path) -> None:
    (kok / "testler" / "test_bos.py").write_text("def yardimci() -> None: ...\n")
    hatalar = katalog.dogrula([adim("a", test="testler/test_bos.py")], kok)
    assert any("test islevi yok" in h for h in hatalar)


def test_islev_denetimi_ast_ile_tam_eslesme(kok: Path) -> None:
    kotu = (
        "testler/test_t.py::test_",
        "testler/test_t.py::test_hayalet",
        "testler/test_t.py::est_x",
    )
    for ref in kotu:
        assert katalog.dogrula([adim("a", test=ref)], kok), ref
    assert katalog.dogrula([adim("a", test="testler/test_t.py::test_m")], kok) == []


def test_bozuk_toml_acik_hata_verir(kok: Path, capsys: pytest.CaptureFixture[str]) -> None:
    (kok / "kayit").mkdir()
    (kok / "kayit" / "adimlar.toml").write_text('[[adim]]\nad = "a\n')
    assert katalog.main(["katalog"], kok) == 1
    hata = capsys.readouterr().err
    assert "adimlar.toml" in hata
    assert "line" in hata
    assert "Traceback" not in hata


def test_testler_disina_kacis_ve_symlink_kirmizi(kok: Path, tmp_path: Path) -> None:
    (kok / "betikler").mkdir()
    (kok / "betikler" / "test_dis.py").write_text("def test_d() -> None: ...\n")
    (kok / "testler" / "test_link.py").symlink_to(kok / "betikler" / "test_dis.py")
    for yol in ("testler/../betikler/test_dis.py", "testler/test_link.py"):
        hatalar = katalog.dogrula([adim("a", test=yol)], kok)
        assert any("test_*.py olmali" in h for h in hatalar), yol


def test_test_ile_baslamayan_islev_reddedilir(kok: Path) -> None:
    (kok / "testler" / "test_h.py").write_text("def helper() -> None: ...\ndef test_a(): ...\n")
    hatalar = katalog.dogrula([adim("a", test="testler/test_h.py::helper")], kok)
    assert any("test ile baslamali" in h for h in hatalar)


def test_async_test_islevi_taninir(kok: Path) -> None:
    (kok / "testler" / "test_as.py").write_text("async def test_z() -> None: ...\n")
    assert katalog.dogrula([adim("a", test="testler/test_as.py::test_z")], kok) == []
    assert katalog.dogrula([adim("a", test="testler/test_as.py")], kok) == []
