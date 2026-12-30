"""`.gitleaks.toml` istisnası dar kalır: özet satırı geçer, aynı dosyadaki sahte anahtar yakalanır."""

from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
AYAR = KOK / ".gitleaks.toml"
OZET = "537f74732a52717b892f65aae710850c3f2f960b6c1eea325aa413f073416af4"
# Parçalı yazılır ki bu dosyanın kendisi bulgu olmasın.
JETON = "gh" + "p_" + "x7Kq2mZ9vRt4LwB8nYc3HsD6fJg1PaUe5TiO"


@unittest.skipUnless(shutil.which("gitleaks"), "gitleaks yok")
class GitleaksIstisnasi(unittest.TestCase):
    def bulgular(self, ad: str, satir: str) -> list[str]:
        with tempfile.TemporaryDirectory() as t:
            dosya = Path(t) / "kaynak" / ad
            dosya.parent.mkdir()
            dosya.write_text(f"[dosya]\n{satir}\n", encoding="utf-8")
            rapor = Path(t) / "rapor.json"
            komut = ["gitleaks", "dir", str(dosya.parent), "-c", str(AYAR), "--no-banner", "-f", "json", "-r", str(rapor)]
            subprocess.run(komut, capture_output=True, check=False)
            return [b["RuleID"] for b in json.loads(rapor.read_text(encoding="utf-8"))]

    def test_ozet_satiri_gecer(self):
        for ad, satir in [
            (".sablon-ozet.toml", f'"scripts/kapi.py" = "{OZET}"'),
            (".sablon-ozet.toml", f'".kapi-esikler.toml" = "{OZET}"'),
            (".sablon-ozet.toml.jinja", f'"{{{{ arac_dizin }}}}/kapi.py" = "{OZET}"'),
            (".sablon-ozet.toml.jinja", f'{{% endif %}}{{% if rakip %}}"tests/kapi.py" = "{OZET}"'),
        ]:
            self.assertEqual(self.bulgular(ad, satir), [], satir)

    def test_sahte_anahtar_ozet_dosyasinda_da_yakalanir(self):
        for satir in [
            f'"api_key" = "{OZET}"',
            f'api_key = "{OZET}"',
            f'"scripts/kapi.py" = "{JETON}"',
            f'"scripts/kapi.py" = "{OZET}" # api_key = "{OZET[::-1]}"',
        ]:
            self.assertNotEqual(self.bulgular(".sablon-ozet.toml", satir), [], satir)

    def test_istisna_yalniz_ozet_dosyasindadir(self):
        self.assertNotEqual(self.bulgular("ayar.toml", f'"scripts/api_key.py" = "{OZET}"'), [])

    def test_urune_giden_ayar_aynidir(self):
        self.assertEqual((KOK / "yigin/godot-oyun/.gitleaks.toml").read_text("utf-8"), AYAR.read_text("utf-8"))


if __name__ == "__main__":
    unittest.main()
