"""arac.py ve ci_adim.py testleri (agsiz; indirme sahte).

Calistirma: python3 -m unittest discover -s ortak/betikler -p 'test_*.py'
"""

import contextlib
import hashlib
import io
import shutil
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import arac
import ci_adim

HERE = Path(__file__).resolve().parent


def tar_gz(ad: str, icerik: bytes) -> bytes:
    tampon = io.BytesIO()
    with tarfile.open(fileobj=tampon, mode="w:gz") as tar:
        bilgi = tarfile.TarInfo(ad)
        bilgi.size = len(icerik)
        bilgi.mode = 0o755
        tar.addfile(bilgi, io.BytesIO(icerik))
    return tampon.getvalue()


class AracTest(unittest.TestCase):
    def setUp(self) -> None:
        self.onbellek = Path(tempfile.mkdtemp()) / "sablonlar-araclar"
        self.addCleanup(shutil.rmtree, self.onbellek.parent, True)

    def test_tablo_sabit_surum_ve_sha(self):
        self.assertEqual(set(arac.ARACLAR), {"actionlint", "zizmor", "oasdiff", "gitleaks"})
        self.assertEqual(arac.ARACLAR["actionlint"].surum, "1.7.12")
        self.assertEqual(arac.ARACLAR["zizmor"].surum, "1.32.0")
        self.assertEqual(arac.ARACLAR["oasdiff"].surum, "1.39.0")
        for ad, a in arac.ARACLAR.items():
            self.assertRegex(a.sha256, r"^[0-9a-f]{64}$", ad)
            url = a.url.format(surum=a.surum)
            self.assertTrue(url.startswith("https://github.com/"), url)
            self.assertIn(a.surum, url)
            self.assertRegex(url, r"linux.{0,4}(x64|amd64)|x86_64-unknown-linux")
            self.assertNotIn("latest", url)

    def test_gitleaks_env_ile_ayni(self):
        env = (HERE.parent / "gitleaks.env").read_text(encoding="utf-8")
        self.assertIn(f"GITLEAKS_SURUM={arac.ARACLAR['gitleaks'].surum}\n", env)
        self.assertIn(f"GITLEAKS_SHA256={arac.ARACLAR['gitleaks'].sha256}\n", env)

    def test_onbellek_xdg_ve_home(self):
        self.assertEqual(
            arac.onbellek_dizini({"XDG_CACHE_HOME": "/c"}), Path("/c/sablonlar-araclar")
        )
        self.assertEqual(
            arac.onbellek_dizini({"HOME": "/ev"}), Path("/ev/.cache/sablonlar-araclar")
        )

    def test_sha_uyusmazsa_hata_ve_bozuk_dosya_kalmaz(self):
        def bozuk(url, hedef):
            hedef.write_bytes(b"bozuk arsiv icerigi")

        for ad in arac.ARACLAR:
            for _ in range(2):  # yeniden denemede de kirmizi
                with (
                    mock.patch.object(arac, "indir", bozuk),
                    self.assertRaisesRegex(arac.AracError, "sha256 uyusmuyor"),
                ):
                    arac.hazirla(ad, self.onbellek)
            self.assertEqual([p.name for p in self.onbellek.iterdir()], [])

    def test_dogru_arsiv_acilir_ve_onbellekten_gelir(self):
        veri = tar_gz("zizmor", b"#!/bin/sh\necho ok\n")
        sahte = arac.Arac(
            "9.9.9",
            hashlib.sha256(veri).hexdigest(),
            "https://github.com/x/{surum}/linux_x64.tar.gz",
        )
        cagri = []

        def indir(url, hedef):
            cagri.append(url)
            hedef.write_bytes(veri)

        with (
            mock.patch.dict(arac.ARACLAR, {"zizmor": sahte}),
            mock.patch.object(arac, "indir", indir),
        ):
            ikili = arac.hazirla("zizmor", self.onbellek)
            self.assertEqual(ikili.read_bytes(), b"#!/bin/sh\necho ok\n")
            self.assertEqual(arac.hazirla("zizmor", self.onbellek), ikili)
        self.assertEqual(cagri, ["https://github.com/x/9.9.9/linux_x64.tar.gz"])

    def test_indirme_hatasi_cikis_1(self):
        def ag_yok(url, hedef):
            raise arac.AracError("ag yok")

        with (
            mock.patch.object(arac, "indir", ag_yok),
            mock.patch.object(arac, "onbellek_dizini", lambda: self.onbellek),
            contextlib.redirect_stderr(io.StringIO()) as err,
        ):
            self.assertEqual(arac.main(["oasdiff", "--version"]), 1)
        self.assertIn("indirilemedi", err.getvalue())

    def test_bilinmeyen_ve_argumansiz(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(arac.main([]), 1)
            self.assertEqual(arac.main(["bilinmeyen-arac"]), 1)
            self.assertEqual(arac.main(["--dizin"]), 1)

    def test_dizin_ikilinin_dizinini_yazar_kosmaz(self):
        ikili = Path(self.onbellek) / "x" / "gitleaks"
        cikti = io.StringIO()
        with mock.patch.object(arac, "hazirla", return_value=ikili), contextlib.redirect_stdout(cikti):
            self.assertEqual(arac.main(["--dizin", "gitleaks"]), 0)
        self.assertEqual(cikti.getvalue(), f"{ikili.parent}\n")


class CiAdimTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp, True)
        self.env = {
            "RUNNER_TEMP": self.tmp,
            "TABAN_DALI": "main",
            "OPENAPI_DOSYA": "docs/openapi.json",
        }
        self.komutlar: list[list[str]] = []

    def kos(self, kod=0):
        def f(argv):
            self.komutlar.append(argv)
            return kod

        return f

    def test_kapi_tabanli_ve_tabansiz(self):
        self.assertEqual(ci_adim.kapi(self.env, self.kos(), lambda d, y, h: True), 0)
        self.assertIn("--onceki-taban", self.komutlar[0])
        self.assertTrue(self.komutlar[1][-1].endswith("mimari_denetim.py"))
        self.komutlar.clear()
        self.assertEqual(ci_adim.kapi({**self.env, "TABAN_DALI": ""}, self.kos()), 0)
        self.assertNotIn("--onceki-taban", self.komutlar[0])

    def test_kapi_ilk_kirmizida_durur(self):
        self.assertEqual(ci_adim.kapi(self.env, self.kos(3), lambda d, y, h: False), 3)
        self.assertEqual(len(self.komutlar), 1)

    def test_oasdiff_tabanda_yoksa_atlar(self):
        with contextlib.redirect_stdout(io.StringIO()) as out:
            self.assertEqual(ci_adim.oasdiff(self.env, self.kos(), lambda d, y, h: False), 0)
        self.assertIn("oasdiff atlandi", out.getvalue())
        self.assertEqual(self.komutlar, [])

    def test_oasdiff_kirici_degisiklik_kodunu_doner(self):
        self.assertEqual(ci_adim.oasdiff(self.env, self.kos(1), lambda d, y, h: True), 1)
        self.assertEqual(self.komutlar[0][2:6], ["oasdiff", "breaking", "--fail-on", "ERR"])

    def test_kullanim(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(ci_adim.main([]), 2)
            self.assertEqual(ci_adim.main(["yok"]), 2)


if __name__ == "__main__":
    unittest.main()
