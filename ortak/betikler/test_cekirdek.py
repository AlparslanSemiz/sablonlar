"""Walking skeleton: sablondan uretilen cekirdek ilk gunden yesil (kur + kontrol), ag/uv onbellegi gerekir."""

import shutil
import subprocess
import unittest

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

    def kos(self, *argv: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(argv, cwd=self.urun, capture_output=True, text=True, timeout=ZAMAN_ASIMI, check=False)

    def test_kur_ve_kontrol_yesil(self) -> None:
        kur = self.kos("python3", "betikler/gorev.py", "kur")
        self.assertEqual(kur.returncode, 0, kur.stdout + kur.stderr)
        if shutil.which("builtalready"):  # kuruluysa kur, beceriyi urune yazar (yoksa adim atlanir)
            self.assertTrue((self.urun / ".claude/skills/builtalready/SKILL.md").is_file(), kur.stderr)
        kontrol = self.kos(".venv/bin/python", "betikler/gorev.py", "kontrol")
        self.assertEqual(kontrol.returncode, 0, kontrol.stdout[-2000:] + kontrol.stderr[-2000:])
        self.assertTrue((self.urun / ".iz").is_dir(), "kontrol iz adim gunlugu yazmadi")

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
