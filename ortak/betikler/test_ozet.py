"""godot-oyun sapma listesi (yigin/godot-oyun/.sablon-ozet.toml.jinja) güncel ve kapsamı doğru."""

import importlib.util
import unittest
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]


def ozet_modulu():
    spec = importlib.util.spec_from_file_location("ozet", KOK / "betikler" / "ozet.py")
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


class OzetTesti(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.ozet = ozet_modulu()
        cls.yollar = cls.ozet.sahipli_dosyalar(KOK)

    def test_liste_guncel(self) -> None:
        yazili = (KOK / self.ozet.HEDEF).read_text(encoding="utf-8")
        self.assertEqual(yazili, self.ozet.liste(KOK), "bayat: `python3 betikler/ozet.py` koş")

    def test_ortak_dosyalar_listede_oyununkiler_degil(self) -> None:
        for yol in ("src/kabuk/kabuk.gd", "src/his/gecis.gd", "{{ arac_dizin }}/gorev.py.jinja", "tests/py/test_sapma.py.jinja"):
            self.assertIn(yol, self.yollar)
        for yol in self.yollar:
            self.assertFalse(yol.startswith(("src/ana/", "src/gorunum/", "varlik/", "magaza/")), yol)
            self.assertFalse(yol.endswith((".uid", ".import")), yol)

    def test_oyunun_diye_ayrilan_her_ad_gercek_bir_dosyadir(self) -> None:
        hepsi = [y.relative_to(KOK / self.ozet.YIGIN).as_posix() for y in (KOK / self.ozet.YIGIN / "tests").rglob("*") if y.is_file()]
        for desen in self.ozet.OYUNUN:
            self.assertTrue(any(self.ozet.uyar(y, (desen,)) for y in hepsi), desen)


if __name__ == "__main__":
    unittest.main()
