"""goc_kapisi.py birim testleri (stdlib unittest; gercek git, gecici dizinde)."""

import subprocess
import tempfile
import unittest
from pathlib import Path

import goc_kapisi as g

GIT = ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false"]


def git(repo: Path, *args: str) -> None:
    subprocess.run(["git", "-C", str(repo), *GIT, *args], check=True, capture_output=True)


class AdBicimi(unittest.TestCase):
    def test_kaynak_jinja_ayraci_tasimaz(self) -> None:
        # Urune `{% include %}` ile gelir: jinja ayraci (ornegin regex niceleyicisi) sessizce bozulur.
        kaynak = (Path(__file__).parent / "goc_kapisi.py").read_text(encoding="utf-8")
        for ayrac in ("{" + "{", "{" + "%", "{" + "#"):
            self.assertNotIn(ayrac, kaynak)

    def test_duzgun_sira_yesil(self) -> None:
        self.assertEqual(g.ad_bulgulari(["0002_b.sql", "0001_a.sql"], ".sql"), [])

    def test_atlanan_ve_yinelenen_numara(self) -> None:
        b = g.ad_bulgulari(["0001_a.sql", "0003_c.sql", "0003_d.sql"], ".sql")
        self.assertTrue(any("numara atlandi" in x for x in b))
        self.assertTrue(any("ayni numarali" in x for x in b))

    def test_bicimsiz_ve_geri_alma_adi(self) -> None:
        b = g.ad_bulgulari(["ilk.sql", "0001_a.sql", "0002_a_down.sql"], ".sql")
        self.assertTrue(any("ilk.sql" in x for x in b))
        self.assertTrue(any("ileri-only" in x for x in b))


class Degismezlik(unittest.TestCase):
    def setUp(self) -> None:
        self._t = tempfile.TemporaryDirectory()
        self.repo = Path(self._t.name)
        git(self.repo, "init", "-q")
        (self.repo / "migrations").mkdir()
        (self.repo / "migrations" / "0001_a.sql").write_text("CREATE TABLE a (x);\n")
        git(self.repo, "add", "-A")
        git(self.repo, "commit", "-qm", "ilk")

    def tearDown(self) -> None:
        self._t.cleanup()

    def test_yeni_goc_eklemek_yesil(self) -> None:
        (self.repo / "migrations" / "0002_b.sql").write_text("CREATE TABLE b (y);\n")
        self.assertEqual(g.denetle(self.repo, "migrations", ".sql"), [])

    def test_uygulanmis_goc_degisirse_kirmizi(self) -> None:
        (self.repo / "migrations" / "0001_a.sql").write_text("CREATE TABLE a (x, z);\n")
        b = g.denetle(self.repo, "migrations", ".sql")
        self.assertEqual(len(b), 1)
        self.assertIn("degistirilemez (M)", b[0])

    def test_silinen_goc_kirmizi(self) -> None:
        (self.repo / "migrations" / "0001_a.sql").unlink()
        self.assertTrue(any("(D)" in x for x in g.denetle(self.repo, "migrations", ".sql")))

    def test_git_disinda_degismezlik_atlanir(self) -> None:
        with tempfile.TemporaryDirectory() as t:
            (Path(t) / "m").mkdir()
            (Path(t) / "m" / "0001_a.sql").write_text("x")
            self.assertEqual(g.denetle(Path(t), "m", ".sql"), [])

    def test_dizin_yoksa_kirmizi(self) -> None:
        self.assertEqual(g.denetle(self.repo, "yok", ".sql"), ["yok: goc dizini yok"])


if __name__ == "__main__":
    unittest.main()
