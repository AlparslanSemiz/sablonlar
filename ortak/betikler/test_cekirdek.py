"""Walking skeleton: sablondan uretilen cekirdek ilk gunden yesil (kur + kontrol), ag/uv onbellegi gerekir."""

import os
import secrets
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

    @unittest.skipUnless(shutil.which("lefthook"), "lefthook yok")
    def test_push_kancasi_yesili_gecirir_kirmiziyi_reddeder(self) -> None:
        """`kur`un yazdigi kanca: temiz kod (git disi .env ile) gider, bozuk ya da sinanmamis commit gitmez."""
        git = ("git", "-c", "user.name=sablon test", "-c", "user.email=sablon@example.invalid",
               "-c", "commit.gpgsign=false")  # fmt: skip
        self.kos("python3", "betikler/gorev.py", "kur")
        uzak = str(self.urun.parent / "uzak.git")
        self.kos("git", "init", "-q", "--bare", uzak)
        dosya = self.urun / "src" / "iskelet" / "selam.py"
        asil = dosya.read_text(encoding="utf-8")
        ortam = self.urun / ".env"
        sir = f'\nX = "ghp_{secrets.token_hex(18)}"\n'
        ortam.write_text(sir, encoding="utf-8")
        self.addCleanup(ortam.unlink)
        try:
            # (commit'lenen ek, push aninda calisma agacindaki ek, push gecer mi)
            for ek, agac, gecer in (("", "", True), ("\nimport os\n", "\nimport os\n", False),
                                    ("\nimport os\n", "", False), (sir, sir, False)):  # fmt: skip
                with self.subTest(ek=ek, agac=agac):
                    dosya.write_text(asil + ek, encoding="utf-8")
                    self.kos(*git, "add", "-A")
                    self.kos(*git, "commit", "-q", "--allow-empty", "-m", "deneme")
                    dosya.write_text(asil + agac, encoding="utf-8")
                    push = self.kos(*git, "push", uzak, "HEAD:refs/heads/ana")
                    self.assertEqual(push.returncode == 0, gecer, push.stdout[-2000:] + push.stderr[-2000:])
                    yerel = self.kos("git", "rev-parse", "HEAD").stdout
                    uzaktaki = self.kos("git", "-C", uzak, "rev-parse", "refs/heads/ana").stdout
                    self.assertEqual(yerel == uzaktaki, gecer)
        finally:
            dosya.write_text(asil, encoding="utf-8")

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
