"""uzunluk.py testleri (unittest, stdlib): sinirlar, test dislama, 0 dosya, argumanlar."""

import importlib
import io
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

uzunluk = importlib.import_module("uzunluk")


def fonksiyon_kaynagi(satir: int, ad: str = "f") -> str:
    """Tam `satir` satirlik fonksiyon (def satiri dahil)."""
    return f"def {ad}() -> None:\n" + "    pass\n" * (satir - 1)


def dosya_kaynagi(satir: int) -> str:
    return "x = 1\n" * satir


class GeciciDizin(unittest.TestCase):
    def setUp(self) -> None:
        self._gecici = tempfile.TemporaryDirectory()
        self.addCleanup(self._gecici.cleanup)
        self.kok = Path(self._gecici.name)

    def yaz(self, ad: str, icerik: str) -> Path:
        yol = self.kok / ad
        yol.parent.mkdir(parents=True, exist_ok=True)
        yol.write_text(icerik, encoding="utf-8")
        return yol

    def kos(self, *argv: str) -> tuple[int, str, str]:
        cikti, hata = io.StringIO(), io.StringIO()
        with redirect_stdout(cikti), redirect_stderr(hata):
            kod = uzunluk.main([*argv])
        return kod, cikti.getvalue(), hata.getvalue()

    def kos_kok(self, fonksiyon: int = 50, dosya: int = 300) -> tuple[int, str, str]:
        return self.kos("--kok", str(self.kok), "--fonksiyon", str(fonksiyon), "--dosya", str(dosya))


class FonksiyonSiniri(GeciciDizin):
    def test_50_satir_gecer(self) -> None:
        self.yaz("a.py", fonksiyon_kaynagi(50))
        self.assertEqual(self.kos_kok()[0], 0)

    def test_51_satir_kirar(self) -> None:
        self.yaz("a.py", fonksiyon_kaynagi(51, "uzun"))
        kod, _, hata = self.kos_kok()
        self.assertEqual(kod, 1)
        self.assertIn("uzun() 51 satir", hata)
        self.assertIn("a.py:1", hata)

    def test_dekorator_satiri_sayilmaz(self) -> None:
        kaynak = "import functools\n\n@functools.cache\n@functools.cache\n" + fonksiyon_kaynagi(50)
        self.yaz("a.py", kaynak)
        self.assertEqual(self.kos_kok()[0], 0)

    def test_ic_ice_ve_async_fonksiyon_da_sayilir(self) -> None:
        ic = "".join("        pass\n" for _ in range(50))
        self.yaz("a.py", "def dis() -> None:\n    def ic() -> None:\n" + ic)
        self.yaz("b.py", "async def f() -> None:\n" + "    pass\n" * 50)
        kod, _, hata = self.kos_kok()
        self.assertEqual(kod, 1)
        self.assertIn("ic() 51 satir", hata)
        self.assertIn("f() 51 satir", hata)

    def test_sinir_arguman_olarak_gelir(self) -> None:
        self.yaz("a.py", fonksiyon_kaynagi(10))
        self.assertEqual(self.kos_kok(fonksiyon=10)[0], 0)
        self.assertEqual(self.kos_kok(fonksiyon=9)[0], 1)


class DosyaSiniri(GeciciDizin):
    def test_300_satir_gecer(self) -> None:
        self.yaz("a.py", dosya_kaynagi(300))
        self.assertEqual(self.kos_kok()[0], 0)

    def test_301_satir_kirar(self) -> None:
        self.yaz("a.py", dosya_kaynagi(301))
        kod, _, hata = self.kos_kok()
        self.assertEqual(kod, 1)
        self.assertIn("dosya 301 satir", hata)

    def test_sinir_arguman_olarak_gelir(self) -> None:
        self.yaz("a.py", dosya_kaynagi(20))
        self.assertEqual(self.kos_kok(dosya=20)[0], 0)
        self.assertEqual(self.kos_kok(dosya=19)[0], 1)


class TaramaKapsami(GeciciDizin):
    def test_sifir_dosya_kirar(self) -> None:
        kod, _, hata = self.kos_kok()
        self.assertEqual(kod, 1)
        self.assertIn("taranan dosya sayisi 0", hata)

    def test_yalniz_test_dosyasi_olan_kok_sifir_sayilir(self) -> None:
        self.yaz("tests/test_a.py", dosya_kaynagi(1))
        self.assertEqual(self.kos_kok()[0], 1)

    def test_testler_taranmaz(self) -> None:
        self.yaz("a.py", dosya_kaynagi(1))
        self.yaz("tests/uzun.py", dosya_kaynagi(400))
        self.yaz("pkg/test_b.py", fonksiyon_kaynagi(80))
        self.yaz("pkg/c_test.py", dosya_kaynagi(400))
        self.yaz("pkg/conftest.py", dosya_kaynagi(400))
        kod, cikti, _ = self.kos_kok()
        self.assertEqual(kod, 0)
        self.assertIn("1 dosya tarandi", cikti)

    def test_venv_ve_node_modules_taranmaz(self) -> None:
        self.yaz("a.py", dosya_kaynagi(1))
        self.yaz(".venv/lib/b.py", dosya_kaynagi(400))
        self.yaz("node_modules/x/c.py", dosya_kaynagi(400))
        self.assertEqual(self.kos_kok()[0], 0)

    def test_birden_cok_kok_ve_tek_dosya_koku(self) -> None:
        self.yaz("src/a.py", dosya_kaynagi(1))
        tek = self.yaz("scripts/b.py", dosya_kaynagi(2))
        kod, cikti, _ = self.kos(
            "--kok", str(self.kok / "src"), "--kok", str(tek), "--fonksiyon", "50", "--dosya", "300"
        )
        self.assertEqual(kod, 0)
        self.assertIn("2 dosya tarandi", cikti)

    def test_olmayan_kok_sifir_dosya_sayilir(self) -> None:
        kod, _, hata = self.kos(
            "--kok", str(self.kok / "yok"), "--fonksiyon", "50", "--dosya", "300"
        )
        self.assertEqual(kod, 1)
        self.assertIn("0", hata)

    def test_sozdizimi_hatasi_kirar(self) -> None:
        self.yaz("a.py", "def (:\n")
        kod, _, hata = self.kos_kok()
        self.assertEqual(kod, 1)
        self.assertIn("ayristirilamadi", hata)

    def test_tum_ihlaller_ayri_satirda_basilir(self) -> None:
        self.yaz("a.py", fonksiyon_kaynagi(60, "f1") + fonksiyon_kaynagi(60, "f2"))
        _, _, hata = self.kos_kok(dosya=100)
        self.assertEqual(len(hata.strip().splitlines()), 3)


class Argumanlar(GeciciDizin):
    def test_eksik_arguman_kirar(self) -> None:
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as istisna:
            uzunluk.main(["--kok", str(self.kok)])
        self.assertEqual(istisna.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
