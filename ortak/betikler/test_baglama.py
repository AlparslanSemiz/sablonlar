"""Yerel kapilarin urunlere baglandigini sablon dosyalarindan denetler (uretim gerekmez)."""

import re
import unittest
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
# cekirdek yığın değil seviye ağacıdır (scripts/ yok; kendi testi: test_adlar.py, test_cekirdek.py)
YIGINLAR = sorted(p.name for p in (KOK / "yigin").iterdir() if p.is_dir() and p.name != "cekirdek")
TS = ("astro-site", "hono-ssr", "hono-workers", "ts-kutuphane", "vite-react")
CHECK_GATES = tuple(y for y in YIGINLAR if (KOK / "yigin" / y / "scripts/check_gates.py.jinja").exists())


def oku(*parca: str) -> str:
    return (KOK.joinpath(*parca)).read_text(encoding="utf-8")


class BaglamaTesti(unittest.TestCase):
    def test_her_yiginda_yerel_kontrol_ortaktan_gelir(self) -> None:
        for yigin in YIGINLAR:
            with self.subTest(yigin=yigin):
                metin = oku("yigin", yigin, "scripts", "yerel_kontrol.py.jinja")
                self.assertIn("include 'ortak/betikler/yerel_kontrol.py'", metin)

    def test_check_gates_olan_yiginlarda_kanonik_esik_kopyasi_var(self) -> None:
        self.assertGreaterEqual(len(CHECK_GATES), 6)
        for yigin in CHECK_GATES:
            with self.subTest(yigin=yigin):
                metin = oku("yigin", yigin, "scripts", "kanonik-esikler.toml.jinja")
                self.assertIn("include 'ortak/esikler.toml'", metin)

    def test_ts_kontrol_mimari_is_akisi_ve_araclari_kosar(self) -> None:
        for yigin in TS:
            with self.subTest(yigin=yigin):
                metin = oku("yigin", yigin, "package.json.jinja")
                kontrol = re.search(r'"kontrol": "node scripts/kontrol.ts ([^"]*)"', metin)
                assert kontrol is not None
                kapilar = re.sub(r"\{%.*?%\}", " ", kontrol.group(1)).split()
                self.assertEqual(kapilar[:3], ["kapi", "iz", "mimari"])
                for kapi in ("is-akisi", "araclar"):
                    self.assertIn(kapi, kapilar)
                for ad, komut in (
                    ("mimari", "python3 scripts/mimari_denetim.py"),
                    ("is-akisi", "python3 scripts/yerel_kontrol.py is-akisi"),
                    ("araclar", "python3 scripts/yerel_kontrol.py araclar"),
                ):
                    self.assertIn(f'"{ad}": "{komut}"', metin)

    def test_python_gorev_kontrolu_mimari_is_akisi_ve_araclari_kosar(self) -> None:
        for yigin, beklenen in (("python-cli", ("mimari", "is-akisi", "araclar")), ("godot-oyun", ("is-akisi", "araclar"))):
            with self.subTest(yigin=yigin):
                dizin = "{{ arac_dizin }}" if yigin == "godot-oyun" else "scripts"
                metin = oku("yigin", yigin, dizin, "gorev.py.jinja")
                kontrol = metin.split("KONTROL = (", 1)[1].split(")\n", 1)[0]
                for kapi in beklenen:
                    self.assertIn(f'"{kapi}",', kontrol)
                    self.assertRegex(metin, rf'"{kapi}": \[f"\{{UV\}} python scripts/\w+\.py')

    def test_pre_push_kapi_ve_mimari_godot_haric(self) -> None:
        metin = oku("ortak", "lefthook.yml.jinja")
        self.assertIn("pre-push:", metin)
        push = metin.split("pre-push:", 1)[1]
        self.assertIn("python3 scripts/check_gates.py", push)
        self.assertIn("python3 scripts/mimari_denetim.py", push)
        self.assertIn("yigin != 'godot-oyun'", metin.split("pre-push:", 1)[0].rsplit("{%-", 1)[1])

    def test_agents_ci_ayrica_demez(self) -> None:
        for yigin in CHECK_GATES:
            with self.subTest(yigin=yigin):
                metin = oku("yigin", yigin, "AGENTS.md.jinja")
                self.assertNotIn("CI ayrıca", metin)
                self.assertIn("`kontrol` içinde `scripts/mimari_denetim.py` de koşar", metin)

    def test_risks_yanlis_yakalar_ifadesi_yok(self) -> None:
        for yol in (KOK / "yigin").glob("*/RISKS.md*"):
            with self.subTest(yol=yol.name):
                self.assertNotIn("(ortak CI adımı) bunu yakalar", yol.read_text(encoding="utf-8"))
                self.assertNotIn("Ortak CI adımı yakalar", yol.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
