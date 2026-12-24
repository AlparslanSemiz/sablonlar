"""Push kapisi: cekirdek urunun gercek git kancasi, gercek ciplak depoya push ile sinanir."""

import os
import secrets
import shutil
import subprocess
import unittest

import cekirdek_uret

GIT = ("git", "-c", "user.name=sablon test", "-c", "user.email=sablon@example.invalid", "-c", "commit.gpgsign=false")


@unittest.skipUnless(shutil.which("uv") and shutil.which("lefthook"), "uv ya da lefthook yok")
class PushKapisiTesti(unittest.TestCase):
    """Baslangic: `ana` dali kapidan gecip gonderildi ve uzaktaki esini izliyor."""

    def setUp(self) -> None:
        self.addCleanup(cekirdek_uret.temizle)
        self.urun = cekirdek_uret.uret("itme")
        self.selam = self.urun / "src" / "itme" / "selam.py"
        self.asil = self.selam.read_text(encoding="utf-8")
        self.sir = f'\nX = "ghp_{secrets.token_hex(18)}"\n'
        (self.urun / ".env").write_text(self.sir, encoding="utf-8")  # git disi: kapiyi kirmamali
        uzak = str(self.urun.parent / "uzak.git")
        self.git("init", "-q", "--bare", uzak)
        self.git("remote", "add", "origin", uzak)
        self.git("switch", "-q", "-c", "ana")
        kur = self.kos("python3", "betikler/gorev.py", "kur")
        self.assertEqual(kur.returncode, 0, kur.stderr)
        self.commit("")
        self.push_beklenen(True, "passed", "-u", "origin", "ana")

    def kos(self, *argv: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(argv, cwd=self.urun, env=dict(os.environ), capture_output=True, text=True, check=False)

    def git(self, *args: str) -> str:
        sonuc = self.kos(*GIT, *args)
        self.assertEqual(sonuc.returncode, 0, sonuc.stderr)
        return sonuc.stdout

    def commit(self, ek: str) -> None:
        self.selam.write_text(self.asil + ek, encoding="utf-8")
        self.git("add", "-A")
        self.git("commit", "-q", "--allow-empty", "-m", "deneme")

    def push_beklenen(self, gecer: bool, ileti: str, *args: str) -> None:
        """Cikis kodu, neden (`ileti`) ve uzaktaki dallar: red varsa uzak depo degismez."""
        once = self.git("ls-remote", "origin")
        sonuc = self.kos(*GIT, "push", *args)
        cikti = sonuc.stdout + sonuc.stderr
        self.assertEqual(sonuc.returncode == 0, gecer, cikti[-3000:])
        self.assertIn(ileti, cikti)
        if not gecer:
            self.assertEqual(self.git("ls-remote", "origin"), once)

    def test_izleme_dali_esitken_baska_dal_reddedilir(self) -> None:
        self.git("switch", "-q", "-c", "baska")
        self.commit("\ndef (\n")
        self.git("switch", "-q", "ana")
        self.push_beklenen(False, "refs/heads/baska HEAD degil", "origin", "baska")

    def test_izleme_dali_esitken_duz_push_kapiyi_kosar(self) -> None:
        self.push_beklenen(True, "passed")

    def test_bozuk_commit_reddedilir_agacta_duzeltilse_de(self) -> None:
        self.commit("\nimport os\n")
        self.push_beklenen(False, "selam.py")
        self.selam.write_text(self.asil, encoding="utf-8")
        self.push_beklenen(False, "commit'lenmemis degisiklik")

    def test_sonradan_silinmis_sir_reddedilir(self) -> None:
        self.commit(self.sir)
        self.commit("")
        self.push_beklenen(False, "leaks found")


if __name__ == "__main__":
    unittest.main()
