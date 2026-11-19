"""kapi_ek testleri: cakisma kalintisi kapisi (dogru pozitif ve yanlis pozitif yonu).

Cakisma isaretleri bu kaynakta satir basinda yazilmaz: dize birlestirmeyle uretilir.
Calistirma: python3 -m unittest discover -s ortak/betikler -p 'test_*.py'
"""

import contextlib
import io
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import check_gates
import kapi_ek

HERE = Path(__file__).resolve().parent
SOL = "<" * 7
SAG = ">" * 7
ORTA = "=" * 7
BIRLESIK = f"a\n{SOL} HEAD\nx\n{ORTA}\ny\n{SAG} dal\nb\n"


class KalintiTest(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo, ignore_errors=True)

    def yaz(self, ad: str, metin: str | bytes) -> Path:
        yol = self.repo / ad
        yol.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(metin, bytes):
            yol.write_bytes(metin)
        else:
            yol.write_text(metin, encoding="utf-8")
        return yol

    def bulgu(self) -> list[str]:
        return kapi_ek.kalinti_denetle(self.repo)

    def test_temiz_depo(self) -> None:
        self.yaz("a.py", "x = 1\n")
        self.assertEqual(self.bulgu(), [])

    def test_uc_isaret_yakalanir(self) -> None:
        self.yaz("src/a.ts", BIRLESIK)
        bulgu = self.bulgu()
        self.assertEqual(len(bulgu), 3)
        self.assertIn("src/a.ts:2:", bulgu[0])
        self.assertIn("src/a.ts:6:", bulgu[2])

    def test_isaret_satir_sonu_ve_crlf(self) -> None:
        self.yaz("a.txt", f"{SOL}\r\n{ORTA}\r\n{SAG}")
        self.assertEqual(len(self.bulgu()), 3)

    def test_rej_ve_orig_dosyalari(self) -> None:
        self.yaz("src/a.ts.rej", "x\n")
        self.yaz("b.orig", "")
        bulgu = self.bulgu()
        self.assertEqual(len(bulgu), 2)
        self.assertTrue(any("a.ts.rej" in b for b in bulgu))
        self.assertTrue(any("b.orig" in b for b in bulgu))

    def test_jinja_dosyasi_isaret_tasirsa_yakalanir_ad_dislamasi_yok(self) -> None:
        self.yaz("a.md.jinja", BIRLESIK)
        self.assertEqual(len(self.bulgu()), 3)

    def test_yanlis_pozitif_setext_baslik(self) -> None:
        self.yaz("a.md", "Baslik\n===\n\nBaslik iki\n========\n\nYedi\n" + ORTA + "x\n")
        self.assertEqual(self.bulgu(), [])

    def test_yanlis_pozitif_satir_ici_ve_bosluk_kuyrugu(self) -> None:
        self.yaz("a.txt", f"x {SOL} y\n a = {ORTA}\n{ORTA} x\n{SOL}<\n{SAG}>\n{ORTA}=\n")
        self.assertEqual(self.bulgu(), [])

    def test_yanlis_pozitif_jinja_dosyasi(self) -> None:
        self.yaz("a.py.jinja", "{% if x %}\nA = 1\n{% endif %}\n{{ ad }} {# not #}\n")
        self.assertEqual(self.bulgu(), [])

    def test_urun_dizinleri_taranmaz(self) -> None:
        for d in ("node_modules/p", ".git", ".venv/lib", "dist"):
            self.yaz(f"{d}/x.txt", BIRLESIK)
            self.yaz(f"{d}/y.rej", "")
        self.assertEqual(self.bulgu(), [])

    def test_ikili_dosya_atlanir(self) -> None:
        self.yaz("a.bin", b"\0\1" + BIRLESIK.encode())
        self.assertEqual(self.bulgu(), [])

    def test_verilen_dosyalar(self) -> None:
        temiz = self.yaz("t.txt", "x\n")
        kirli = self.yaz("k.txt", BIRLESIK)
        dislanan = self.yaz("node_modules/n.txt", BIRLESIK)
        self.assertEqual(kapi_ek.kalinti_denetle(self.repo, [temiz]), [])
        self.assertEqual(len(kapi_ek.kalinti_denetle(self.repo, [kirli])), 3)
        self.assertEqual(kapi_ek.kalinti_denetle(self.repo, [dislanan]), [])
        self.assertEqual(kapi_ek.kalinti_denetle(self.repo, [self.repo / "yok.txt"]), [])

    def test_ek_denetle_kalinti_verir(self) -> None:
        self.yaz("k.txt", BIRLESIK)
        self.assertEqual(len(kapi_ek.ek_denetle(self.repo, {}, "python-cli", "urun")), 3)


class KomutSatiriTest(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo, ignore_errors=True)

    def kos(self, *arg: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(  # noqa: S603
            [sys.executable, str(HERE / "kapi_ek.py"), *arg],
            cwd=self.repo,
            capture_output=True,
            text=True,
            check=False,
            env={**os.environ, "PYTHONPATH": str(HERE)},
        )

    def test_temiz_cikis_0(self) -> None:
        (self.repo / "a.txt").write_text("x\n", encoding="utf-8")
        sonuc = self.kos("kalinti")
        self.assertEqual((sonuc.returncode, sonuc.stdout), (0, ""))

    def test_kalinti_cikis_1_ve_mesaj(self) -> None:
        (self.repo / "a.txt").write_text(BIRLESIK, encoding="utf-8")
        sonuc = self.kos("kalinti")
        self.assertEqual(sonuc.returncode, 1)
        self.assertIn("CAKISMA KALINTISI", sonuc.stdout)
        self.assertIn("a.txt:2:", sonuc.stdout)

    def test_dosya_listesi_yalniz_onlari_tarar(self) -> None:
        (self.repo / "a.txt").write_text(BIRLESIK, encoding="utf-8")
        (self.repo / "b.txt").write_text("x\n", encoding="utf-8")
        self.assertEqual(self.kos("kalinti", "b.txt").returncode, 0)
        self.assertEqual(self.kos("kalinti", "a.txt", "b.txt").returncode, 1)

    def test_bilinmeyen_komut_cikis_2(self) -> None:
        self.assertEqual(self.kos("baska").returncode, 2)
        self.assertEqual(self.kos().returncode, 2)


class CheckGatesBaglantiTest(unittest.TestCase):
    def test_calistir_kalinti_bulgusu_verir(self) -> None:
        repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, repo, ignore_errors=True)
        (repo / ".copier-answers.yml").write_text("yigin: python-cli\nseviye: urun\n", encoding="utf-8")
        (repo / "x.txt").write_text(BIRLESIK, encoding="utf-8")
        esik = repo / "e.toml"
        esik.write_text(
            "dosya_satir = 300\nfonksiyon_satir = 50\nbilissel_karmasiklik = 15\nparametre = 4\n"
            "ic_ice_blok = 3\nkapsama = 80\nmutasyon = 60\nkopya_min_token = 60\n"
            "kopya_min_satir = 6\nkopya_yuzde = 0\n",
            encoding="utf-8",
        )
        with contextlib.redirect_stdout(io.StringIO()):
            bulgu = check_gates.calistir(repo, esik, None)
        self.assertEqual(len([b for b in bulgu if "cakisma isareti" in b]), 3)


if __name__ == "__main__":
    unittest.main()
