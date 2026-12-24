"""Walking skeleton: sablondan uretilen cekirdek ilk gunden yesil (kur + kontrol), ag/uv onbellegi gerekir."""

import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

import cekirdek_uret

ZAMAN_ASIMI = 600


@unittest.skipUnless(shutil.which("uv"), "uv yok")
class CekirdekUctanUcaTesti(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.urun = cekirdek_uret.uret("iskelet")

    @classmethod
    def tearDownClass(cls) -> None:
        cekirdek_uret.temizle()

    def kos(self, *argv: str, cwd: Path | None = None, **env: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(argv, cwd=cwd or self.urun, env={**os.environ, **env}, capture_output=True,
                              text=True, timeout=ZAMAN_ASIMI, check=False)  # fmt: skip

    def test_kur_hazir_araci_urun_kokunde_kurar_hatasi_kurulumu_kirmaz(self) -> None:
        """Sahte `builtalready` PATH'te: alt klasorden de `init <urun koku>`; cikis 1 `kur`u dusurmez."""
        with tempfile.TemporaryDirectory() as gecici:
            sahte, iz = Path(gecici) / "builtalready", Path(gecici) / "cagri"
            betik = f"import sys\nopen({str(iz)!r}, 'w').write(' '.join(sys.argv[1:]))\nsys.exit(1)\n"
            sahte.write_text("#!/usr/bin/env python3\n" + betik, encoding="utf-8")
            sahte.chmod(0o755)
            yol = f"{gecici}{os.pathsep}{os.environ['PATH']}"
            kur = self.kos("python3", "../betikler/gorev.py", "kur", cwd=self.urun / "src", PATH=yol)
            self.assertEqual(kur.returncode, 0, kur.stdout + kur.stderr)
            self.assertEqual(iz.read_text(encoding="utf-8").strip(), f"init {self.urun.resolve()}")
            self.assertIn("UYARI: builtalready init basarisiz", kur.stderr)

    def test_kur_ve_kontrol_iki_kez_yesil(self) -> None:
        kur = self.kos("python3", "betikler/gorev.py", "kur")
        self.assertEqual(kur.returncode, 0, kur.stdout + kur.stderr)
        for kosu in (1, 2):  # ikinci kosu ilkinin urettigi onbellekleri (__pycache__, .iz) de gorur
            with self.subTest(kosu=kosu):
                kontrol = self.kos(".venv/bin/python", "betikler/gorev.py", "kontrol")
                self.assertEqual(kontrol.returncode, 0, kontrol.stdout[-2000:] + kontrol.stderr[-2000:])
        self.assertTrue((self.urun / ".iz").is_dir(), "kontrol iz adim gunlugu yazmadi")

    def test_kur_env_yasagini_ekler_oteki_ayarlari_korur(self) -> None:
        ayar = self.urun / ".claude" / "settings.json"
        ayar.parent.mkdir(exist_ok=True)
        ayar.write_text('{"permissions": {"deny": ["Bash(rm:*)"]}, "model": "x"}', encoding="utf-8")
        self.kos("python3", "betikler/gorev.py", "kur")
        ilk = ayar.read_text(encoding="utf-8")
        yasak = ["Bash(rm:*)", "Read(.env)", "Read(.env.*)", "Read(!.env.example)"]
        self.assertEqual(json.loads(ilk)["permissions"]["deny"], yasak)
        self.assertEqual(json.loads(ilk)["model"], "x")
        self.kos("python3", "betikler/gorev.py", "kur")
        self.assertEqual(ayar.read_text(encoding="utf-8"), ilk)

    def test_tip_kapisi_olmayan_metodu_yakalar(self) -> None:
        self.kos("python3", "betikler/gorev.py", "kur")
        dosya = self.urun / "src" / "iskelet" / "tip_hatasi.py"
        dosya.write_text("def buyut(ad: str) -> str:\n    return ad.uper()\n", encoding="utf-8")
        self.addCleanup(dosya.unlink)
        tip = self.kos(".venv/bin/python", "betikler/gorev.py", "tip")
        self.assertEqual(tip.returncode, 1, tip.stdout + tip.stderr)
        self.assertIn("reportAttributeAccessIssue", tip.stdout)

    def test_bicim_urun_adina_bagli_degil(self) -> None:
        """Kisa ve uzun urun adiyla da `lint` yesil (uretilen satir boyu ada gore kirilmamali)."""
        for ad in ("ab", "cok-uzun-bir-urun-adi-ornegi"):
            with self.subTest(ad=ad):
                urun = cekirdek_uret.uret(ad)
                self.kos("python3", "betikler/gorev.py", "kur", cwd=urun)
                lint = self.kos(".venv/bin/python", "betikler/gorev.py", "lint", cwd=urun)
                self.assertEqual(lint.returncode, 0, lint.stdout[-2000:] + lint.stderr[-2000:])

    def test_ajan_komutu_gercek_surecle_ve_alt_klasorden_lint(self) -> None:
        self.kos("python3", "betikler/gorev.py", "kur")
        bayat = self.kos(".venv/bin/python", "betikler/gorev.py", "ajan", "bayat")
        self.assertEqual(bayat.returncode, 0, bayat.stdout + bayat.stderr)
        lint = self.kos("../.venv/bin/python", "../betikler/gorev.py", "lint", cwd=self.urun / "src")
        self.assertEqual(lint.returncode, 0, lint.stdout[-1500:] + lint.stderr[-1500:])

    def test_eski_urunun_dolu_defteri_guncellemede_silinmez(self) -> None:
        """v0.6.3 defter dosyasini sablondan veriyordu; yeni sablonda yok ama urunun kaydi kalir."""
        git = ("git", *cekirdek_uret.GIT_AYAR)
        sablon, eski = self.urun.parent / "sablon", self.urun.parent / "eski"
        cek = self.kos(*git, "fetch", "-q", str(cekirdek_uret.KOK), "tag", "v0.6.3", cwd=sablon)
        if cek.returncode:
            self.skipTest("v0.6.3 etiketi yok (sig klon)")
        self.kos(*git, "commit", "-q", "--allow-empty", "-m", "yeni", cwd=sablon)  # etiket basina bir commit
        self.kos(*git, "tag", "v9.9.9", cwd=sablon)
        copier = cekirdek_uret.copier_komutu()
        self.kos(*copier, "copy", "--vcs-ref", "v0.6.3", "--defaults", "--data", "yigin=python-cli",
                 "--data", "seviye=cekirdek", "--data", "ad=eski", str(sablon), str(eski))  # fmt: skip
        defter = eski / "iz" / "defter.jsonl"
        self.assertEqual(defter.read_text(encoding="utf-8"), "")
        defter.write_text('{"karar": "x"}\n', encoding="utf-8")
        for args in (("init", "-q"), ("add", "-A"), ("commit", "-q", "-m", "ilk")):
            self.kos(*git, *args, cwd=eski)
        sonuc = self.kos(*copier, "update", "--defaults", "--vcs-ref", "v9.9.9", cwd=eski)
        self.assertEqual(sonuc.returncode, 0, sonuc.stderr[-2000:])
        self.assertFalse((eski / "iz" / "defter.py").exists(), "guncelleme uygulanmadi")
        self.assertEqual(defter.read_text(encoding="utf-8"), '{"karar": "x"}\n')

    def test_cli_uctan_uca(self) -> None:
        self.kos("python3", "betikler/gorev.py", "kur")
        sonuc = self.kos(".venv/bin/python", "-m", "iskelet", "selamla", "Dünya")
        self.assertEqual((sonuc.returncode, sonuc.stdout), (0, "Merhaba, Dünya!\n"))

    def test_testsiz_adim_katalogu_kirar_belge_bayatlayinca_kirar(self) -> None:
        self.kos("python3", "betikler/gorev.py", "kur")
        katalog = self.urun / "kayit" / "adimlar.toml"
        asil = katalog.read_text(encoding="utf-8")
        try:
            katalog.write_text(asil + asil.replace('"selam"', '"x"').replace("test = ", "ktest = "))
            self.assertEqual(self.kos(".venv/bin/python", "betikler/gorev.py", "katalog").returncode, 1)
            self.assertNotEqual(self.kos(".venv/bin/python", "betikler/gorev.py", "belge-kontrol").returncode, 0)
            self.assertEqual(self.kos(".venv/bin/python", "betikler/gorev.py", "belge").returncode, 0)
            self.assertEqual(self.kos(".venv/bin/python", "betikler/gorev.py", "belge-kontrol").returncode, 0)
        finally:
            katalog.write_text(asil, encoding="utf-8")
            self.kos(".venv/bin/python", "betikler/gorev.py", "belge")


if __name__ == "__main__":
    unittest.main()
