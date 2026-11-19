"""check_gates, kapi_ts ve kapi_python testleri: her denetim icin yesil ve kirmizi vaka.

Ornek urunler gecici dizinde bugunku yigin bicimiyle (P1 tabani) yazilir; ag ve arac gerekmez.
Calistirma: python3 -m unittest discover -s ortak/betikler -p 'test_*.py'
"""

import contextlib
import io
import json
import shutil
import subprocess
import tempfile
import tomllib
import unittest
from pathlib import Path
from typing import Any

import check_gates
import kapi_esik
import kapi_python
import kapi_ts

HERE = Path(__file__).resolve().parent
ESIKLER = (
    "dosya_satir = 300\nfonksiyon_satir = 50\nbilissel_karmasiklik = 15\nparametre = 4\n"
    "ic_ice_blok = 3\nkapsama = 80\nmutasyon = 60\ndal_sayisi = 12\n"
    "kopya_min_token = 60\nkopya_min_satir = 6\nkopya_yuzde = 0\n"
)
SIL = object()
KURALLAR = {
    ("complexity", "useMaxParams"): ("max", 4),
    ("complexity", "noExcessiveLinesPerFunction"): ("maxLines", 50),
    ("complexity", "noExcessiveCognitiveComplexity"): ("maxAllowedComplexity", 15),
    ("style", "noExcessiveLinesPerFile"): ("maxLines", 300),
    ("nursery", "noExcessiveNestedBlocks"): ("max", 3),
}
PYPROJECT = """[tool.ruff]
line-length = 100
exclude = [".venv"]
[tool.ruff.lint]
preview = true
explicit-preview-rules = true
select = ["E", "F", "PL", "PLR0912", "PLR0917", "PLR1702"]
[tool.ruff.lint.pylint]
max-branches = 12
max-args = 4
max-positional-args = 4
max-nested-blocks = 3
[tool.ruff.lint.per-file-ignores]
"tests/**" = ["S101", "PLR2004", "PLR0913"]
[tool.complexipy]
paths = ["src"]
max-complexity-allowed = 15
[tool.pytest.ini_options]
addopts = "-ra --cov=pkg --cov-fail-under=80"
[tool.importlinter]
root_package = "pkg"
[[tool.importlinter.contracts]]
name = "katmanlar"
type = "layers"
layers = ["pkg.a", "pkg.b"]
broken_contract_guidance = "Ust katman alt katmani import eder; yonu duzelt."
[[tool.importlinter.contracts]]
name = "kardesler"
type = "acyclic_siblings"
ancestors = ["pkg.shared", "pkg.features.*"]
broken_contract_guidance = "Dongudeki ortak parcayi alt module tasi."
[[tool.importlinter.contracts]]
name = "adaptorler"
type = "protected"
protected_modules = ["pkg.features.*.adapters"]
allowed_importers = ["pkg.cli"]
broken_contract_guidance = "Adaptoru yalniz cli import eder."
[[tool.importlinter.contracts]]
name = "ozel"
type = "private_modules"
packages_with_private_modules = ["pkg"]
broken_contract_guidance = "Ozel modulu disaridan import etme."
"""
GOREV = "uzunluk:\n\t$(RUN) python scripts/uzunluk.py --dosya 300 --fonksiyon 50\n"
JSCPD = {
    "mode": "strict",
    "minTokens": 60,
    "minLines": 6,
    "threshold": 0,
    "format": ["typescript"],
    "path": ["src"],
    "ignore": ["**/node_modules/**", "**/dist/**", "**/*.test.ts", "tests/**", "e2e/**"],
}


def yaz(kok: Path, ad: str, metin: str) -> None:
    """Dosyayi (ust dizinleriyle) yazar."""
    yol = kok / ad
    yol.parent.mkdir(parents=True, exist_ok=True)
    yol.write_text(metin, encoding="utf-8")


def yaz_json(kok: Path, ad: str, veri: object) -> None:
    yaz(kok, ad, json.dumps(veri, indent=2))


def ts_urun(kok: Path, yigin: str = "hono-workers", seviye: str = "urun") -> None:
    """Bugunku TS yigin bicimi: biome.json + extends taban, stryker, jscpd, uzunluk betigi."""
    yaz(
        kok, ".copier-answers.yml", f"_commit: v0.1.0\nyigin: {yigin}\nseviye: {seviye}\nad: urun\n"
    )
    yaz(kok, ".kapi-esikler.toml", ESIKLER)
    yaz_json(kok, ".kapi-taban.json", dict.fromkeys(check_gates.TURLER, 0))
    rules: dict[str, Any] = {}
    for (grup, kural), (secenek, deger) in KURALLAR.items():
        rules.setdefault(grup, {})[kural] = {"level": "error", "options": {secenek: deger}}
    rules["suspicious"] = {"noExplicitAny": "error"}
    test_ov = {
        "includes": ["**/*.test.ts", "e2e/**"],
        "linter": {"rules": {"complexity": {"noExcessiveLinesPerFunction": "off"}}},
    }
    yaz_json(
        kok,
        "biome.taban.json",
        {"linter": {"enabled": True, "rules": rules}, "overrides": [test_ov]},
    )
    files = {"includes": ["**", "!!coverage", "!!node_modules", "!package-lock.json", "!**/*.md"]}
    yaz(
        kok,
        "biome.json",
        f'// yorum\n{{"extends": ["./biome.taban.json"], "files": {json.dumps(files)},}}\n',
    )
    yaz_json(
        kok,
        "stryker.config.json",
        {"mutate": ["src/features/*/core.ts"], "thresholds": {"break": 60}},
    )
    yaz_json(kok, ".jscpd.json", {**JSCPD, "format": ["typescript", "tsx"]})
    uzunluk = "node scripts/dosya-uzunlugu.mjs --kok src --sinir 300 --uzanti .ts"
    yaz_json(kok, "package.json", {"scripts": {"uzunluk": uzunluk}})
    yaz(kok, "src/a.ts", "export const a = 1;\n")


def py_urun(kok: Path, seviye: str = "urun") -> None:
    """Bugunku python-cli bicimi: pyproject, uzunluk betigi, scripts/gorev.py, jscpd."""
    yaz(kok, ".copier-answers.yml", f"yigin: python-cli\nseviye: {seviye}\nad: urun\n")
    yaz(kok, ".kapi-esikler.toml", ESIKLER)
    yaz_json(kok, ".kapi-taban.json", dict.fromkeys(check_gates.TURLER, 0))
    yaz(kok, "pyproject.toml", PYPROJECT)
    yaz(kok, "scripts/gorev.py", GOREV)
    yaz(kok, "scripts/uzunluk.py", "X = 1\n")
    yaz_json(kok, ".jscpd.json", {**JSCPD, "format": ["python"], "path": ["src", "scripts"]})
    yaz(kok, "src/pkg/a.py", "A = 1\n")


def degistir(kok: Path, ad: str, yol: tuple[str, ...], deger: object) -> None:
    """JSON dosyasinda yol'daki degeri ayarlar (SIL: siler)."""
    veri = kapi_ts.jsonc_coz((kok / ad).read_text(encoding="utf-8"))
    hedef = veri
    for anahtar in yol[:-1]:
        hedef = hedef[anahtar]
    if deger is SIL:
        del hedef[yol[-1]]
    else:
        hedef[yol[-1]] = deger
    yaz_json(kok, ad, veri)


def metin_degistir(kok: Path, ad: str, eski: str, yeni: str) -> None:
    metin = (kok / ad).read_text(encoding="utf-8")
    if eski not in metin:
        raise AssertionError(f"{ad}: {eski!r} yok")
    yaz(kok, ad, metin.replace(eski, yeni, 1))


class Temel(unittest.TestCase):
    def setUp(self) -> None:
        self.kok = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.kok, ignore_errors=True)

    def temizle(self) -> None:
        for alt in self.kok.iterdir():
            shutil.rmtree(alt) if alt.is_dir() else alt.unlink()

    def ts(self, yigin: str = "hono-workers", seviye: str = "urun") -> None:
        """Her cagrida dizin sifirlanir; alt vakalar birbirini etkilemez."""
        self.temizle()
        ts_urun(self.kok, yigin, seviye)

    def py(self, seviye: str = "urun") -> None:
        self.temizle()
        py_urun(self.kok, seviye)

    def bulgu(self) -> list[str]:
        return check_gates.calistir(self.kok, None, None)

    def temiz(self) -> None:
        self.assertEqual(self.bulgu(), [])

    def kirmizi(self, parca: str) -> None:
        bulgu = self.bulgu()
        self.assertTrue(any(parca in b for b in bulgu), f"{parca!r} yok: {bulgu}")


class BiomeTesti(Temel):
    def test_yesil_iki_yigin_iki_seviye(self) -> None:
        for yigin in ("hono-workers", "vite-react"):
            for seviye in ("prototip", "urun"):
                with self.subTest(yigin=yigin, seviye=seviye):
                    self.ts(yigin, seviye)
                    self.temiz()

    def test_kural_gevsetme_kapatma_silme(self) -> None:
        for (grup, kural), (secenek, deger) in KURALLAR.items():
            yol = ("linter", "rules", grup, kural)
            vakalar = {
                "esik": (yol + ("options", secenek), 500, "esigi"),
                "warn": (yol + ("level",), "warn", "error duzeyinde degil"),
                "off": (yol, "off", "error duzeyinde degil"),
                "silme": (yol, SIL, "silinmis"),
            }
            for ad, (yolu, yeni, parca) in vakalar.items():
                with self.subTest(kural=kural, vaka=ad):
                    self.ts()
                    degistir(self.kok, "biome.taban.json", yolu, yeni)
                    self.kirmizi(
                        f"{grup}/{kural} {parca}"
                        if ad != "esik"
                        else f"{kural} {secenek}=500 {parca}"
                    )
            self.assertEqual(deger, KURALLAR[(grup, kural)][1])

    def test_esikte_tam_deger_yesil_ve_esik_sikilasirsa_da_yesil(self) -> None:
        self.ts()
        degistir(
            self.kok,
            "biome.taban.json",
            ("linter", "rules", "style", "noExcessiveLinesPerFile", "options", "maxLines"),
            200,
        )
        self.temiz()

    def test_biome_esigi_5001_degil_500_kirar_ve_eksik_secenek_kirar(self) -> None:
        self.ts()
        degistir(
            self.kok,
            "biome.json",
            ("linter",),
            {"rules": {"complexity": {"useMaxParams": {"level": "error", "options": {"max": 5}}}}},
        )
        self.kirmizi("useMaxParams max=5")
        self.ts()
        degistir(
            self.kok,
            "biome.taban.json",
            ("linter", "rules", "complexity", "useMaxParams", "options"),
            {},
        )
        self.kirmizi("max verilmemis")

    def test_linter_kapatilamaz(self) -> None:
        self.ts()
        degistir(self.kok, "biome.taban.json", ("linter", "enabled"), False)
        self.kirmizi("linter kapatilmis")

    def test_override_yalniz_test_globunda_serbest(self) -> None:
        kapali = {"linter": {"rules": {"style": {"noExcessiveLinesPerFile": "off"}}}}
        for glob, kirmizi in [
            (["**/*.test.tsx"], False),
            (["e2e/**"], False),
            (["tests/**"], False),
            (["src/**"], True),
            (["src/tests/**"], True),
            (["**/tests/**"], True),
            (["**/*.test.ts", "src/**"], True),
            ([], True),
        ]:
            with self.subTest(glob=glob):
                self.ts()
                degistir(self.kok, "biome.json", ("overrides",), [{"includes": glob, **kapali}])
                if kirmizi:
                    self.kirmizi("overrides[1] (test disi)")
                else:
                    self.temiz()

    def test_override_linter_kapatma_test_disinda_kirar(self) -> None:
        self.ts()
        degistir(
            self.kok,
            "biome.json",
            ("overrides",),
            [{"includes": ["src/**"], "linter": {"enabled": False}}],
        )
        self.kirmizi("linter kapatiliyor")

    def test_kaynak_dislama(self) -> None:
        for desen, kirmizi in [
            ("!src/legacy", True),
            ("!!src", True),
            ("!**/*.test.ts", False),
            ("!!dist", False),
        ]:
            with self.subTest(desen=desen):
                self.ts()
                degistir(self.kok, "biome.json", ("files", "includes"), ["**", desen])
                if kirmizi:
                    self.kirmizi("kaynak dislar")
                else:
                    self.temiz()

    def test_kapsam_daraltma(self) -> None:
        self.ts()
        degistir(self.kok, "biome.json", ("files", "includes"), ["scripts/**"])
        self.kirmizi("kapsami daraltilmis")

    def test_yapilandirma_silinmis_ya_da_bozuk(self) -> None:
        self.ts()
        (self.kok / "biome.taban.json").unlink()
        self.kirmizi("biome.taban.json: yapilandirma dosyasi yok")
        self.ts()
        (self.kok / "biome.json").unlink()
        self.kirmizi("biome.json: yapilandirma dosyasi yok")
        self.ts()
        yaz(self.kok, "biome.json", "{bozuk")
        self.kirmizi("okunamadi")

    def test_extends_cozumlenemeyen(self) -> None:
        self.ts()
        degistir(self.kok, "biome.json", ("extends",), ["@baska/paket"])
        self.kirmizi("extends cozumlenemedi")


class DigerTsTesti(Temel):
    def test_stryker(self) -> None:
        for yol, deger, parca in [
            (("thresholds", "break"), 40, "thresholds.break 40"),
            (("thresholds", "break"), SIL, "thresholds.break None"),
            (("mutate",), [], "mutate bos"),
            (("mutate",), ["!src/a.ts"], "mutate bos"),
        ]:
            with self.subTest(yol=yol, deger=deger):
                self.ts()
                degistir(self.kok, "stryker.config.json", yol, deger)
                self.kirmizi(parca)
        self.ts()
        degistir(self.kok, "stryker.config.json", ("thresholds", "break"), 75)
        self.temiz()

    def test_stryker_dosyasi_yalniz_urunde_sart(self) -> None:
        self.ts(seviye="urun")
        (self.kok / "stryker.config.json").unlink()
        self.kirmizi("stryker.config.json: yapilandirma dosyasi yok")
        self.ts(seviye="prototip")
        (self.kok / "stryker.config.json").unlink()
        self.temiz()

    def test_uzunluk_betigi(self) -> None:
        self.ts()
        degistir(
            self.kok,
            "package.json",
            ("scripts", "uzunluk"),
            "node scripts/dosya-uzunlugu.mjs --sinir 500",
        )
        self.kirmizi("--sinir 500 > esik 300")
        degistir(
            self.kok,
            "package.json",
            ("scripts", "uzunluk"),
            "node scripts/dosya-uzunlugu.mjs --kok src",
        )
        self.kirmizi("--sinir verilmemis")
        degistir(self.kok, "package.json", ("scripts", "uzunluk"), SIL)
        self.temiz()

    def test_jscpd(self) -> None:
        for ad, deger, parca in [
            ("threshold", 5, "threshold=5"),
            ("minTokens", 200, "minTokens=200"),
            ("minLines", 20, "minLines=20"),
            ("mode", "weak", "mode strict degil"),
            ("semantic", True, "deterministik mod"),
            ("format", ["python"], "format yigina uygun degil"),
            ("path", ["lib"], "path src'yi"),
            ("ignore", ["**/dist/**", "src/**"], "ignore kaynak dislar: src/**"),
            ("ignore", ["**/tests/**"], "ignore kaynak dislar"),
            ("threshold", SIL, "threshold verilmemis"),
        ]:
            with self.subTest(ad=ad, deger=deger):
                self.ts()
                degistir(self.kok, ".jscpd.json", (ad,), deger)
                self.kirmizi(parca)
        self.ts()
        (self.kok / ".jscpd.json").unlink()
        self.kirmizi(".jscpd.json: yapilandirma dosyasi yok")


class PythonTesti(Temel):
    def test_yesil(self) -> None:
        for seviye in ("prototip", "urun"):
            self.py(seviye)
            self.temiz()

    def test_pyproject_degisiklikleri_kirar(self) -> None:
        vakalar = [
            ('"PL", "PLR0912", ', "", "PLR0912 secili degil"),
            ("max-branches = 12\n", "", "max-branches verilmemis"),
            ("max-branches = 12", "max-branches = 13", "max-branches=13"),
            ('[tool.ruff.lint.per-file-ignores]\n', '[tool.ruff.lint.per-file-ignores]\n"src/**" = ["PLR0912"]\n', "per-file-ignores 'src/**' PLR0912"),
            ('"PLR0917", ', "", "PLR0917 secili degil"),
            (', "PLR1702"', "", "PLR1702 secili degil"),
            ('select = ["E", "F", "PL", ', 'select = ["E", "F", ', "PLR0913 secili degil"),
            ("preview = true", "preview = false", "preview acik degil"),
            ("explicit-preview-rules = true\n", "", "explicit-preview-rules acik degil"),
            (
                "[tool.ruff.lint]\n",
                '[tool.ruff.lint]\nignore = ["PLR0913"]\n',
                "PLR0913 ignore/extend-ignore",
            ),
            (
                "[tool.ruff.lint]\n",
                '[tool.ruff.lint]\nextend-ignore = ["PLR"]\n',
                "PLR1702 ignore/extend-ignore",
            ),
            (
                "[tool.ruff.lint]\n",
                '[tool.ruff.lint]\nignore = ["ALL"]\n',
                "PLR0917 ignore/extend-ignore",
            ),
            ('"tests/**"', '"src/**"', "per-file-ignores 'src/**' PLR0913"),
            ('"tests/**"', '"**/tests/**"', "per-file-ignores '**/tests/**' PLR0913"),
            ('"tests/**"', '"src/pkg/tests/**"', "per-file-ignores 'src/pkg/tests/**'"),
            ('exclude = [".venv"]', 'exclude = ["src"]', "exclude kaynak dislar: src"),
            ('exclude = [".venv"]', 'extend-exclude = ["src/pkg/a.py"]', "exclude kaynak dislar"),
            ("max-args = 4", "max-args = 5", "max-args=5"),
            ("max-positional-args = 4\n", "", "max-positional-args verilmemis"),
            ("max-nested-blocks = 3", "max-nested-blocks = 4", "max-nested-blocks=4"),
            (
                "max-complexity-allowed = 15",
                "max-complexity-allowed = 16",
                "max-complexity-allowed=16",
            ),
            ('paths = ["src"]', 'paths = ["tests"]', "paths src'yi kapsamiyor"),
            (
                'layers = ["pkg.a", "pkg.b"]',
                'layers = ["pkg.a"]\nignore_imports = ["pkg.a -> pkg.b"]',
                "ignore_imports",
            ),
            ("--cov-fail-under=80", "--cov-fail-under=70", "cov-fail-under [70.0]"),
            (" --cov-fail-under=80", "", "cov-fail-under yok"),
        ]
        for eski, yeni, parca in vakalar:
            with self.subTest(eski=eski, yeni=yeni):
                self.py()
                metin_degistir(self.kok, "pyproject.toml", eski, yeni)
                self.kirmizi(parca)

    def test_yesil_kalan_degisiklikler(self) -> None:
        for eski, yeni in [
            ('"tests/**"', '"tests/unit/**"'),
            ('exclude = [".venv"]', 'extend-exclude = ["mutants", "node_modules"]'),
            ("max-args = 4", "max-args = 3"),
            ("--cov-fail-under=80", "--cov-fail-under=90"),
            ('select = ["E", "F", "PL"', 'select = ["E", "F", "PLR0913"'),
        ]:
            with self.subTest(eski=eski, yeni=yeni):
                self.py()
                metin_degistir(self.kok, "pyproject.toml", eski, yeni)
                self.temiz()

    def test_prototipte_kapsama_aranmaz(self) -> None:
        self.py("prototip")
        metin_degistir(self.kok, "pyproject.toml", " --cov-fail-under=80", "")
        self.temiz()

    def test_onizleme_kurali_prefix_ile_secilmez(self) -> None:
        self.assertFalse(kapi_python.secili_mi("PLR1702", ["PL", "PLR"], True))
        self.assertTrue(kapi_python.secili_mi("PLR1702", ["PL"], False))
        self.assertTrue(kapi_python.secili_mi("PLR0913", ["PL"], True))
        self.assertTrue(kapi_python.secili_mi("PLR1702", ["PLR1702"], True))

    def test_eksik_bolumler_ve_dosyalar(self) -> None:
        for ad, parca in [
            ("pyproject.toml", "pyproject.toml: yapilandirma dosyasi yok"),
            ("scripts/uzunluk.py", "scripts/uzunluk.py: uzunluk kapisi yok"),
        ]:
            with self.subTest(ad=ad):
                self.py()
                (self.kok / ad).unlink()
                self.kirmizi(parca)
        for bolum in ("tool.complexipy", "tool.importlinter"):
            with self.subTest(bolum=bolum):
                self.py()
                metin = (self.kok / "pyproject.toml").read_text(encoding="utf-8")
                yaz(self.kok, "pyproject.toml", metin.replace(bolum, "tool.baska"))
                self.kirmizi("yapilandirma yok")

    def test_importlinter_guidance_ve_zorunlu_turler(self) -> None:
        guidance = 'broken_contract_guidance = "Ust katman alt katmani import eder; yonu duzelt."\n'
        yok = "'katmanlar': broken_contract_guidance yok"
        vakalar = [
            (guidance, "", yok),
            (guidance, 'broken_contract_guidance = "   "\n', yok),
            ('"acyclic_siblings"', '"independence"', "acyclic_siblings sozlesmesi yok"),
            ('"protected"', '"forbidden"', "protected sozlesmesi yok"),
            ('"private_modules"', '"layers"', "private_modules sozlesmesi yok"),
        ]
        for eski, yeni, parca in vakalar:
            with self.subTest(parca=parca, yeni=yeni):
                self.py()
                metin_degistir(self.kok, "pyproject.toml", eski, yeni)
                self.kirmizi(parca)

    def test_importlinter_guidance_her_sozlesmede(self) -> None:
        self.py()
        metin = (self.kok / "pyproject.toml").read_text(encoding="utf-8")
        satirlar = [s for s in metin.splitlines() if not s.startswith("broken_contract_guidance")]
        yaz(self.kok, "pyproject.toml", "\n".join(satirlar))
        for ad in ("katmanlar", "kardesler", "adaptorler", "ozel"):
            self.kirmizi(f"'{ad}': broken_contract_guidance yok")

    def test_golge_yapilandirma(self) -> None:
        self.py()
        yaz(self.kok, "ruff.toml", "")
        self.kirmizi("ruff.toml: pyproject yapilandirmasini gecersiz kilar")

    def test_uzunluk_bayraklari(self) -> None:
        for yeni, parca in [
            ("--dosya 500 --fonksiyon 50", "dosya_satir siniri 500 > esik 300"),
            ("--dosya 300 --fonksiyon 60", "fonksiyon_satir siniri 60 > esik 50"),
            ("--dosya 300", "fonksiyon_satir siniri verilmemis"),
            ("", "dosya_satir siniri verilmemis"),
        ]:
            with self.subTest(yeni=yeni):
                self.py()
                yaz(self.kok, "scripts/gorev.py", f"uzunluk:\n\tpython scripts/uzunluk.py {yeni}\n")
                self.kirmizi(parca)
        self.py()
        yaz(self.kok, "scripts/gorev.py", "test:\n\tpytest\n")
        self.kirmizi("uzunluk.py cagrilmiyor")


class AstroTesti(Temel):
    """astro-site: Biome + uzunluk + jscpd denetlenir; stryker (mutasyon) yoktur."""

    def astro(self, seviye: str = "urun") -> None:
        self.ts("astro-site", seviye)
        (self.kok / "stryker.config.json").unlink()

    def test_yesil_stryker_olmadan_iki_seviye(self) -> None:
        for seviye in ("prototip", "urun"):
            with self.subTest(seviye=seviye):
                self.astro(seviye)
                self.temiz()

    def test_yigin_gecerli_ama_stryker_yalniz_digerlerinde_sart(self) -> None:
        self.ts("hono-workers", "urun")
        (self.kok / "stryker.config.json").unlink()
        self.kirmizi("stryker.config.json: yapilandirma dosyasi yok")

    def test_kapilar_astro_urununde_de_kirar(self) -> None:
        self.astro()
        degistir(
            self.kok,
            "biome.taban.json",
            ("linter", "rules", "style", "noExcessiveLinesPerFile", "options", "maxLines"),
            500,
        )
        self.kirmizi("noExcessiveLinesPerFile")
        self.astro()
        degistir(self.kok, ".jscpd.json", ("threshold",), 50)
        self.kirmizi("threshold=50")
        self.astro()
        metin_degistir(self.kok, "package.json", "--sinir 300", "--sinir 500")
        self.kirmizi("uzunluk --sinir 500")
        self.astro()
        yaz(self.kok, "src/b.ts", "// biome-ignore lint/style/x: y\nexport const b = 1;\n")
        self.kirmizi("biome_ignore bastirma sayisi")


class BastirmaTesti(Temel):
    def sayim(self) -> dict[str, int]:
        return check_gates.bastirma_say(self.kok)[0]

    def test_python_yorum_sayimi_dizgiyi_saymaz(self) -> None:
        self.py()
        kaynak = (
            'S = "# noqa: E501"\nT = """\n# type: ignore\n"""\nX = 1  # noqa: E501\n'
            "Y = 2  # type: ignore[assignment]\nZ = 3  # pyright: ignore\n"
            "K = 4  # noqa: complexipy\n"
            "# biome-ignore lint: python dosyasinda sayilmaz\n"
        )
        yaz(self.kok, "src/pkg/b.py", kaynak)
        sayac = self.sayim()
        self.assertEqual(sayac["noqa"], 1)
        self.assertEqual(sayac["type_ignore"], 2)
        self.assertEqual(sayac["complexipy_noqa"], 1)
        self.assertEqual(sayac["biome_ignore"], 0)

    def test_ts_yorum_sayimi(self) -> None:
        self.ts()
        kaynak = (
            "const a = '// biome-ignore x';\nconst b = `// @ts-ignore ${a}`;\n"
            "const r = /'/; // biome-ignore lint/style/useConst: sebep\n"
            "// @ts-ignore\n/* @ts-expect-error */\nconst d = a / 2; // @ts-expect-error\n"
            "const j = <p>{/* biome-ignore lint: jsx */}</p>;\n"
        )
        yaz(self.kok, "src/b.tsx", kaynak)
        sayac = self.sayim()
        self.assertEqual(sayac["biome_ignore"], 2)
        self.assertEqual(sayac["ts_ignore"], 3)
        self.assertEqual(sayac["noqa"], 0)

    def test_taban_kirmizi_ve_yesil(self) -> None:
        for dosya, kaynak, tur in [
            ("src/pkg/b.py", "X = 1  # noqa: E501\n", "noqa"),
            ("src/pkg/b.py", "X = 1  # type: ignore\n", "type_ignore"),
            ("src/pkg/b.py", "X = 1  # noqa: complexipy\n", "complexipy_noqa"),
            ("src/b.ts", "// biome-ignore lint/x: sebep\n", "biome_ignore"),
            ("src/b.ts", "// @ts-expect-error sebep\n", "ts_ignore"),
        ]:
            with self.subTest(tur=tur):
                self.py()
                yaz(self.kok, dosya, kaynak)
                self.kirmizi(f"{tur} bastirma sayisi 1 > taban 0")
                degistir(self.kok, ".kapi-taban.json", (tur,), 1)
                self.temiz()

    def test_taban_dosyasi_silinmis_ya_da_gecersiz(self) -> None:
        self.py()
        (self.kok / ".kapi-taban.json").unlink()
        self.kirmizi(".kapi-taban.json: yapilandirma dosyasi yok")
        yaz_json(self.kok, ".kapi-taban.json", {"noqa": -1})
        self.kirmizi("noqa gecersiz")

    def test_hari_dizinler_sayilmaz(self) -> None:
        self.py()
        for dizin in ("node_modules/x", ".venv/lib", ".git/h", "dist", "coverage"):
            yaz(self.kok, f"{dizin}/b.py", "X = 1  # noqa\n")
            yaz(self.kok, f"{dizin}/b.ts", "// @ts-ignore\n")
        self.temiz()

    def test_bozuk_python_dosyasi_kirar(self) -> None:
        self.py()
        yaz(self.kok, "src/pkg/bozuk.py", 'X = """acik\n')
        self.kirmizi("yorumlar ayristirilamadi")

    def test_betigin_kendi_kaynagi_sayima_takilmaz(self) -> None:
        for ad in ("check_gates.py", "kapi_esik.py", "kapi_ts.py", "kapi_python.py"):
            shutil.copy(HERE / ad, self.kok / ad)
        self.assertEqual(self.sayim(), dict.fromkeys(check_gates.TURLER, 0))

    def test_onceki_taban(self) -> None:
        self.py()
        onceki = self.kok.parent / f"{self.kok.name}-onceki.json"
        self.addCleanup(onceki.unlink, missing_ok=True)
        yaz_json(onceki.parent, onceki.name, dict.fromkeys(check_gates.TURLER, 0))
        yaz(self.kok, "src/pkg/b.py", "X = 1  # noqa\n")
        degistir(self.kok, ".kapi-taban.json", ("noqa",), 1)
        self.assertTrue(
            any(
                "noqa tabani 0 -> 1 artmis" in b
                for b in check_gates.calistir(self.kok, None, onceki)
            )
        )
        yaz_json(onceki.parent, onceki.name, {**dict.fromkeys(check_gates.TURLER, 0), "noqa": 1})
        self.assertEqual(check_gates.calistir(self.kok, None, onceki), [])
        yaz_json(onceki.parent, onceki.name, {**dict.fromkeys(check_gates.TURLER, 0), "noqa": 5})
        self.assertEqual(check_gates.calistir(self.kok, None, onceki), [])
        self.assertTrue(
            any(
                "yapilandirma dosyasi yok" in b
                for b in check_gates.calistir(self.kok, None, self.kok / "yok.json")
            )
        )


class KanonikEsikTesti(Temel):
    def kanonik(self, metin: str = ESIKLER) -> Path:
        yol = self.kok.parent / f"{self.kok.name}-kanonik.toml"
        self.addCleanup(yol.unlink, missing_ok=True)
        yol.write_text(metin, encoding="utf-8")
        return yol

    def bulgu_kanonik(self, yol: Path) -> list[str]:
        return check_gates.calistir(self.kok, None, None, yol)

    def test_esit_ve_siki_yesil(self) -> None:
        self.py()
        self.assertEqual(self.bulgu_kanonik(self.kanonik()), [])
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("mutasyon = 60", "mutasyon = 70"))
        self.assertEqual(self.bulgu_kanonik(self.kanonik()), [])

    def test_ust_sinir_gevsetme_kirar(self) -> None:
        for anahtar, eski, yeni in [
            ("dosya_satir", "dosya_satir = 300", "dosya_satir = 301"),
            ("parametre", "parametre = 4", "parametre = 5"),
            ("dal_sayisi", "dal_sayisi = 12", "dal_sayisi = 13"),
            ("kopya_yuzde", "kopya_yuzde = 0", "kopya_yuzde = 1"),
        ]:
            with self.subTest(anahtar=anahtar):
                self.py()
                yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace(eski, yeni))
                bulgu = self.bulgu_kanonik(self.kanonik())
                self.assertTrue(any(f"{anahtar}=" in b and "gevsek" in b for b in bulgu), bulgu)

    def test_alt_sinir_dusurme_kirar_yukseltme_yesil(self) -> None:
        self.py()
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("kapsama = 80", "kapsama = 70"))
        bulgu = self.bulgu_kanonik(self.kanonik())
        self.assertTrue(any("kapsama=70" in b and "gevsek" in b for b in bulgu), bulgu)
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("mutasyon = 60", "mutasyon = 90"))
        self.assertEqual(self.bulgu_kanonik(self.kanonik()), [])

    def test_dal_sayisi_gerekli_anahtar(self) -> None:
        self.py()
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("dal_sayisi = 12\n", ""))
        self.assertTrue(any("dal_sayisi" in b for b in self.bulgu_kanonik(self.kanonik())))

    def test_rapor_anahtarlari_kapi_degil(self) -> None:
        self.py()
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER + "mutasyon_dusuk = 10\n")
        self.assertEqual(self.bulgu_kanonik(self.kanonik(ESIKLER + "mutasyon_dusuk = 60\n")), [])

    def test_kanonik_dosya_yok_ya_da_bozuk_kirar(self) -> None:
        self.py()
        bulgu = self.bulgu_kanonik(self.kok / "yok.toml")
        self.assertTrue(any("kanonik esik dosyasi yok" in b for b in bulgu), bulgu)
        bulgu = self.bulgu_kanonik(self.kanonik("a = ["))
        self.assertTrue(any("kanonik-esikler.toml: okunamadi" in b for b in bulgu), bulgu)

    def test_varsayilan_kanonik_sablondaki_esikler_toml(self) -> None:
        self.py()
        self.assertEqual(self.bulgu(), [])
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("dosya_satir = 300", "dosya_satir = 999"))
        self.assertTrue(any("dosya_satir=999" in b for b in self.bulgu()))

    def test_sablonun_kendi_esikleri_fixture_ile_ayni(self) -> None:
        kanonik = tomllib.loads((HERE.parent / "esikler.toml").read_text(encoding="utf-8"))
        for anahtar, deger in tomllib.loads(ESIKLER).items():
            self.assertEqual(kanonik[anahtar], deger, anahtar)


class GitTabaniTesti(Temel):
    def git(self, *argv: str) -> None:
        subprocess.run(
            ["git", "-C", str(self.kok), "-c", "user.name=t", "-c", "user.email=t@example.invalid", *argv],
            check=True,
            capture_output=True,
        )

    def depo(self) -> None:
        self.py()
        self.git("init", "-q", "-b", "main")
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "ilk")

    def test_calisma_agacinda_taban_artisi_bayraksiz_kirar(self) -> None:
        self.depo()
        yaz(self.kok, "src/pkg/b.py", "X = 1  # noqa\n")
        degistir(self.kok, ".kapi-taban.json", ("noqa",), 1)
        self.assertIn(".kapi-taban.json: noqa tabani 0 -> 1 artmis (HEAD)", self.bulgu())

    def test_degismemis_ve_dusen_taban_yesil(self) -> None:
        self.depo()
        self.temiz()
        yaz(self.kok, "src/pkg/b.py", "X = 1  # noqa\n")
        degistir(self.kok, ".kapi-taban.json", ("noqa",), 1)
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "artis")
        self.temiz()
        degistir(self.kok, ".kapi-taban.json", ("noqa",), 0)
        (self.kok / "src/pkg/b.py").unlink()
        self.temiz()

    def test_commitlenmis_artis_origin_main_ile_yakalanir(self) -> None:
        self.depo()
        self.git("update-ref", "refs/remotes/origin/main", "HEAD")
        yaz(self.kok, "src/pkg/b.py", "X = 1  # noqa\n")
        degistir(self.kok, ".kapi-taban.json", ("noqa",), 1)
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "artis")
        self.assertIn(".kapi-taban.json: noqa tabani 0 -> 1 artmis (origin/main)", self.bulgu())

    def test_acik_onceki_taban_git_yerine_gecer(self) -> None:
        self.depo()
        yaz(self.kok, "src/pkg/b.py", "X = 1  # noqa\n")
        degistir(self.kok, ".kapi-taban.json", ("noqa",), 1)
        onceki = self.kok.parent / f"{self.kok.name}-onceki.json"
        self.addCleanup(onceki.unlink, missing_ok=True)
        yaz_json(onceki.parent, onceki.name, {"noqa": 1})
        self.assertEqual(check_gates.calistir(self.kok, None, onceki), [])

    def test_git_deposu_degilse_ya_da_dosya_yoksa_atlanir(self) -> None:
        self.py()
        self.assertIsNone(kapi_esik.git_tabani(self.kok, "HEAD"))
        self.temiz()
        self.depo()
        self.assertIsNone(kapi_esik.git_tabani(self.kok, "@{upstream}"))
        self.assertEqual(kapi_esik.git_tabani(self.kok, "HEAD"), dict.fromkeys(check_gates.TURLER, 0))


class GirisTesti(Temel):
    def test_esik_dosyasi_ve_cevaplar(self) -> None:
        self.py()
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("parametre = 4\n", ""))
        self.kirmizi("eksik ya da tamsayi olmayan anahtarlar: parametre")
        yaz(self.kok, ".kapi-esikler.toml", ESIKLER.replace("parametre = 4", 'parametre = "4"'))
        self.kirmizi("parametre")
        (self.kok / ".kapi-esikler.toml").unlink()
        self.kirmizi(".kapi-esikler.toml: esik dosyasi yok")
        self.py()
        (self.kok / ".copier-answers.yml").unlink()
        self.kirmizi(".copier-answers.yml: dosya yok")
        yaz(self.kok, ".copier-answers.yml", "yigin: rust\nseviye: urun\n")
        self.kirmizi("yigin/seviye gecersiz")

    def test_esikler_arguman_ve_cikis_kodu(self) -> None:
        self.py()
        cikti = io.StringIO()
        with contextlib.redirect_stdout(cikti):
            kod = check_gates.main(["--repo", str(self.kok)])
        self.assertEqual((kod, cikti.getvalue()), (0, "KAPI UYUMU YESIL\n"))
        yaz(self.kok, "baska.toml", ESIKLER.replace("dosya_satir = 300", "dosya_satir = 200"))
        metin_degistir(self.kok, "scripts/gorev.py", "--dosya 300", "--dosya 250")
        cikti = io.StringIO()
        with contextlib.redirect_stdout(cikti):
            kod = check_gates.main(
                ["--repo", str(self.kok), "--esikler", str(self.kok / "baska.toml")]
            )
        satirlar = cikti.getvalue().splitlines()
        self.assertEqual(kod, 1)
        self.assertEqual(satirlar[-1], "KAPI UYUMU KIRMIZI")
        self.assertIn("scripts/gorev.py: uzunluk.py dosya_satir siniri 250 > esik 200", satirlar[:-1])

    def test_sayim_bayragi(self) -> None:
        self.py()
        yaz(self.kok, "src/pkg/b.py", "X = 1  # noqa\n")
        cikti = io.StringIO()
        with contextlib.redirect_stdout(cikti):
            kod = check_gates.main(["--repo", str(self.kok), "--sayim"])
        self.assertEqual(kod, 0)
        self.assertEqual(json.loads(cikti.getvalue())["noqa"], 1)

    def test_birlesik_ihlaller_satir_satir(self) -> None:
        self.py()
        metin_degistir(self.kok, "pyproject.toml", "max-args = 4", "max-args = 9")
        metin_degistir(
            self.kok, "pyproject.toml", "max-complexity-allowed = 15", "max-complexity-allowed = 99"
        )
        self.assertEqual(len(self.bulgu()), 2)


class YardimciTesti(unittest.TestCase):
    def test_test_glob_mu(self) -> None:
        for desen in [
            "**/*.test.ts",
            "**/*.test.tsx",
            "e2e/**",
            "tests/**",
            "!tests/unit/**",
            "src/a.test.ts",
            "tests",
        ]:
            self.assertTrue(kapi_ts.test_glob_mu(desen), desen)
        for desen in ["src/tests/**", "**/tests/**", "src/**", "**", "src/e2e/**", "src/a.ts"]:
            self.assertFalse(kapi_ts.test_glob_mu(desen), desen)
        self.assertEqual(
            set(kapi_ts.TEST_GLOBS), {"**/*.test.ts", "**/*.test.tsx", "e2e/**", "tests/**"}
        )

    def test_jsonc(self) -> None:
        metin = '{\n // yorum\n "a": "// degil", /* blok */ "b": [1, 2,],\n}\n'
        self.assertEqual(kapi_ts.jsonc_coz(metin), {"a": "// degil", "b": [1, 2]})

    def test_esikler_dosyasi_gercek_sablonla_uyumlu(self) -> None:
        ortak = tomllib.loads((HERE.parent / "esikler.toml").read_text(encoding="utf-8"))
        for anahtar in check_gates.GEREKLI:
            self.assertIn(anahtar, ortak)

    def test_ts_yorumlari(self) -> None:
        self.assertEqual(
            check_gates.ts_yorumlari("a = 1 / 2; // x\nb = /[/]/g; /* y */"), ["// x", "/* y */"]
        )
        self.assertEqual(check_gates.ts_yorumlari("const s = \"// a\"; const t = '/* b */';"), [])

    def test_py_yorumlari(self) -> None:
        self.assertEqual(kapi_python.py_yorumlari('x = "# a"  # b\n'), ["# b"])
        with self.assertRaises(ValueError):
            kapi_python.py_yorumlari('x = """acik\n')


if __name__ == "__main__":
    unittest.main()


class SablonKopyasiTest(unittest.TestCase):
    """Kok iz/ (sablondan birebir kopya, K37) dislamasi kaynak dislamak sayilmaz; baska yol sayilir."""

    def test_iz_kaynak_degil(self) -> None:
        import kapi_ts

        self.assertEqual(kapi_ts.disla_kaynak(["iz", "!!iz", "./iz/**"]), [])
        self.assertEqual(kapi_ts.disla_kaynak(["src/iz", "iz/alt.py", "scripts"]), ["src/iz", "iz/alt.py", "scripts"])
