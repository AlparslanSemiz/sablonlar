"""mimari_denetim testleri: her bulgu türü için kırmızı vaka, tam yeşil vaka, KURALLAR eşitliği."""

import contextlib
import io
import os
import re
import tempfile
import unittest
from unittest import mock
from pathlib import Path

import mimari_denetim as md

KURALLAR_JINJA = Path(__file__).resolve().parent.parent / "kurallar.md.jinja"

ADR = """# 0001: Örnek

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Bağlam.

## Karar

Karar.

## Değerlendirilen seçenekler

- **Birinci:** a
- **İkinci:** b
"""
CI = (
    "jobs:\n  kontrol:\n    uses: AlparslanSemiz/sablonlar/.github/workflows/node-kontrol.yml@v0.1.0\n"
)
AGENTS = "# AGENTS.md\n\n" + "\n".join(md.KURALLAR) + "\n\nSon.\n"


class Repo:
    """Geçici, tam yeşil bir repo kurar; testler tek dosyayı bozar."""

    def __init__(self) -> None:
        self._gecici = tempfile.TemporaryDirectory()
        self.kok = Path(self._gecici.name)
        self.yaz("docs/MIMARI.md", "# Mimari\n\nGerçek içerik.\n")
        self.yaz("docs/adr/0001-ornek.md", ADR)
        self.yaz("AGENTS.md", AGENTS)
        self.yaz("CLAUDE.md", AGENTS)
        self.yaz(".github/workflows/ci.yml", CI)
        self.yaz(".copier-answers.yml", "_commit: v0.1.0\n")

    def yaz(self, yol: str, metin: str) -> None:
        hedef = self.kok / yol
        hedef.parent.mkdir(parents=True, exist_ok=True)
        hedef.write_text(metin, encoding="utf-8")

    def sil(self, yol: str) -> None:
        (self.kok / yol).unlink()

    def kapat(self) -> None:
        self._gecici.cleanup()


class DenetimTesti(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = Repo()
        self.addCleanup(self.repo.kapat)

    def bulgular(self) -> list[str]:
        return md.denetle(self.repo.kok)

    def assert_bulgu(self, parca: str) -> None:
        eslesen = [b for b in self.bulgular() if parca in b]
        self.assertTrue(eslesen, f"'{parca}' bulgusu yok: {self.bulgular()}")

    def test_yesil(self) -> None:
        self.assertEqual(self.bulgular(), [])

    def test_mimari_yok(self) -> None:
        self.repo.sil("docs/MIMARI.md")
        self.assert_bulgu("docs/MIMARI.md yok")

    def test_mimari_yer_tutucu(self) -> None:
        for tutucu in ("{{ ad }}", "‹ad›", "TODO"):
            with self.subTest(tutucu=tutucu):
                self.repo.yaz("docs/MIMARI.md", f"# Mimari\n\n{tutucu}\n")
                self.assert_bulgu("yer tutucu")

    def test_adr_yok(self) -> None:
        self.repo.sil("docs/adr/0001-ornek.md")
        self.assert_bulgu("docs/adr/*.md yok")

    def test_adr_eksik_parcalar(self) -> None:
        olgular = {
            "başlık (": ("# 0001: Örnek\n", ""),
            "Durum:": ("Durum: Kabul edildi\n", ""),
            "## Bağlam": ("## Bağlam\n", ""),
            "## Karar": ("## Karar\n", ""),
        }
        for ad, (silinecek, yerine) in olgular.items():
            with self.subTest(eksik=ad):
                self.repo.yaz("docs/adr/0001-ornek.md", ADR.replace(silinecek, yerine))
                self.assert_bulgu(ad)

    def test_1y_secenek_az(self) -> None:
        self.repo.yaz("docs/adr/0001-ornek.md", ADR.replace("- **İkinci:** b\n", ""))
        self.assert_bulgu("en az 2 seçenek")

    def test_1y_secenek_basligi_yok(self) -> None:
        metin = ADR.split("## Değerlendirilen")[0]
        self.repo.yaz("docs/adr/0001-ornek.md", metin)
        self.assert_bulgu("en az 2 seçenek")

    def test_2y_az_secenek_serbest(self) -> None:
        metin = ADR.replace("Kapı: 1Y", "Kapı: 2Y").replace("- **İkinci:** b\n", "")
        self.repo.yaz("docs/adr/0001-ornek.md", metin)
        self.assertEqual(self.bulgular(), [])

    def test_karma_kapi_1y_sayilir(self) -> None:
        metin = ADR.replace("Kapı: 1Y", "Kapı: 1Y (kimlik), 2Y").replace("- **İkinci:** b\n", "")
        self.repo.yaz("docs/adr/0001-ornek.md", metin)
        self.assert_bulgu("en az 2 seçenek")

    def test_claude_farkli(self) -> None:
        self.repo.yaz("CLAUDE.md", AGENTS + "fazla\n")
        self.assert_bulgu("CLAUDE.md AGENTS.md'den farklı")

    def test_claude_yalniz_agents_ref(self) -> None:
        self.repo.yaz("CLAUDE.md", "@AGENTS.md\n")
        self.assertEqual(self.bulgular(), [])

    def test_claude_yok(self) -> None:
        self.repo.sil("CLAUDE.md")
        self.assert_bulgu("CLAUDE.md yok")

    def test_agents_yok(self) -> None:
        self.repo.sil("AGENTS.md")
        self.assert_bulgu("AGENTS.md yok")

    def test_kural_sapmis(self) -> None:
        sapmis = AGENTS.replace(md.KURALLAR[4], md.KURALLAR[4] + " (gevşetildi)")
        self.repo.yaz("AGENTS.md", sapmis)
        self.repo.yaz("CLAUDE.md", sapmis)
        self.assert_bulgu("kural 5 ortak metinden sapmış")
        self.assertEqual(len(self.bulgular()), 1)

    def test_kural_eksik(self) -> None:
        eksik = AGENTS.replace(md.KURALLAR[10] + "\n", "")
        self.repo.yaz("AGENTS.md", eksik)
        self.repo.yaz("CLAUDE.md", eksik)
        self.assert_bulgu("kural 11 eksik")

    def test_ci_yok(self) -> None:
        self.repo.sil(".github/workflows/ci.yml")
        self.assert_bulgu("ci.yml yok")

    def test_ci_main_ve_etiketsiz(self) -> None:
        yol = "AlparslanSemiz/sablonlar/.github/workflows/"
        for son in ("python-kontrol.yml@main", "python-kontrol.yml@master", "python-kontrol.yml"):
            with self.subTest(son=son):
                self.repo.yaz(".github/workflows/ci.yml", CI + f"  sir:\n    uses: {yol}{son}\n")
                self.assert_bulgu("etiketsiz ya da değişebilir")

    def test_ci_etiketli_cagri_yok(self) -> None:
        self.repo.yaz(".github/workflows/ci.yml", "jobs:\n  a:\n    runs-on: x\n")
        self.assert_bulgu("çağrısı yok")

    def test_ci_yorumdaki_main_sayilmaz(self) -> None:
        self.repo.yaz(".github/workflows/ci.yml", CI + "# uses: AlparslanSemiz/sablonlar/x.yml@main\n")
        self.assertEqual(self.bulgular(), [])

    def test_cevap_dosyasi_yok(self) -> None:
        self.repo.sil(".copier-answers.yml")
        self.assert_bulgu(".copier-answers.yml yok")


class SiteVeKimlikTesti(unittest.TestCase):
    """astro-site yasal yer tutucusu, wrangler kimlikleri ve gerçek e-posta deseni."""

    def setUp(self) -> None:
        self.repo = Repo()
        self.addCleanup(self.repo.kapat)

    def bulgular(self) -> list[str]:
        return md.denetle(self.repo.kok)

    def test_astro_site_yapilandirmasi_yok_kirmizi_diger_yiginda_serbest(self) -> None:
        self.repo.yaz(".copier-answers.yml", "yigin: astro-site\nseviye: urun\n")
        self.assertEqual(self.bulgular(), ["site.config.json yok"])
        self.repo.yaz(".copier-answers.yml", "yigin: hono-workers\n")
        self.assertEqual(self.bulgular(), [])

    def test_yasal_yer_tutucu_kirmizi_doldurulunca_yesil(self) -> None:
        self.repo.yaz(".copier-answers.yml", "yigin: astro-site\n")
        for tutucu in ("‹Sorumlu kişi veya firma›", "TODO", "{" + "{ sorumlu }}"):
            with self.subTest(tutucu=tutucu):
                self.repo.yaz("site.config.json", f'{{"sorumlu": "{tutucu}"}}\n')
                self.assertTrue(
                    any(b.startswith("site.config.json yer tutucu içeriyor") for b in self.bulgular()),
                    self.bulgular(),
                )
        self.repo.yaz("site.config.json", '{"sorumlu": "Kurgusal Örnek Ltd.", "adres": "Musterstr. 1"}\n')
        self.assertEqual(self.bulgular(), [])

    def test_wrangler_gercek_kimlik_kirmizi_yer_tutucu_yesil(self) -> None:
        yer_tutucular = [
            "00000000-0000-0000-0000-000000000000",
            "‹account_id›",
            "<hesap-kimligi>",
            "",
            "YOUR_ACCOUNT_ID",
        ]
        for anahtar in ("account_id", "database_id"):
            for deger in yer_tutucular:
                with self.subTest(anahtar=anahtar, deger=deger):
                    self.repo.yaz("wrangler.jsonc", f'{{ "{anahtar}": "{deger}" }}\n')
                    self.assertEqual(self.bulgular(), [])
        gercek = {
            "account_id": "0123456789abcdef0123456789abcdef",
            "database_id": "4f6b2c1e-8a3d-4e5f-9b7c-1d2e3f4a5b6c",
        }
        for anahtar, deger in gercek.items():
            self.repo.yaz("wrangler.jsonc", f'{{\n  "d1": [{{ "{anahtar}": "{deger}" }}]\n}}\n')
            self.assertEqual(
                self.bulgular(), [f"wrangler.jsonc: {anahtar} yer tutucu değil (gerçek kimlik olabilir)"]
            )
            self.assertNotIn(deger, "".join(self.bulgular()))

    def test_wrangler_toml_ve_alt_dizin_ve_yorum(self) -> None:
        self.repo.yaz("worker/wrangler.toml", 'account_id = "0123456789abcdef0123456789abcdef"\n')
        self.assertEqual(
            self.bulgular(), ["worker/wrangler.toml: account_id yer tutucu değil (gerçek kimlik olabilir)"]
        )
        self.repo.sil("worker/wrangler.toml")
        self.repo.yaz("wrangler.jsonc", '// "account_id": "0123456789abcdef0123456789abcdef"\n{}\n')
        self.assertEqual(self.bulgular(), [])

    def test_gercek_eposta_kirmizi_kurgusal_yesil(self) -> None:
        for kurgusal in (
            "ornek@example.com",
            "a.b@mail.example.org",
            "x@sirket.invalid",
            "y@alan.test",
            "12345+ad@users.noreply.github.com",
            "git" + "@" + "github.com",
            "pkg@1.2.3",
            "uses: org/repo/x.yml@v0.3.0",
        ):
            with self.subTest(kurgusal=kurgusal):
                self.repo.yaz("docs/not.md", f"iletişim: {kurgusal}\n")
                self.assertEqual(self.bulgular(), [])
        # Adresler çalışma anında birleştirilir: depoda gerçek e-posta biçimli düz metin bulunmaz.
        for gercek in (
            "ad.soyad" + "@" + "firma.de",
            "kisi+etiket" + "@" + "gmail.com",
            "k" + "@" + "alt.alan.com.tr",
        ):
            with self.subTest(gercek=gercek):
                self.repo.yaz("src/a.ts", f'const m = "{gercek}";\n')
                bulgular = self.bulgular()
                self.assertEqual(len(bulgular), 1, bulgular)
                self.assertTrue(bulgular[0].startswith("src/a.ts: gerçek e-posta deseni"))
                self.assertNotIn(gercek, bulgular[0])

    def test_eposta_taramasi_kilit_bagimlilik_ve_ikili_dosyayi_atlar(self) -> None:
        adres = "kisi" + "@" + "firma.de"
        self.repo.yaz("package-lock.json", f'{{"author": "{adres}"}}\n')
        self.repo.yaz("node_modules/x/package.json", f'{{"author": "{adres}"}}\n')
        self.repo.yaz(".venv/lib/a.py", f"# {adres}\n")
        (self.repo.kok / "img.png").write_bytes(b"\x89PNG\xff\xfe " + adres.encode())
        self.assertEqual(self.bulgular(), [])


class KomutSatiriTesti(unittest.TestCase):
    def kos(self, argv: list[str]) -> tuple[int, str]:
        cikti = io.StringIO()
        with contextlib.redirect_stdout(cikti):
            kod = md.main(argv)
        return kod, cikti.getvalue()

    def test_yesil_cikis_sifir(self) -> None:
        repo = Repo()
        self.addCleanup(repo.kapat)
        self.assertEqual(self.kos(["--repo", str(repo.kok)]), (0, ""))

    def test_bulgular_satir_satir_ve_cikis_bir(self) -> None:
        repo = Repo()
        self.addCleanup(repo.kapat)
        repo.sil("docs/MIMARI.md")
        repo.sil(".copier-answers.yml")
        kod, cikti = self.kos(["--repo", str(repo.kok)])
        self.assertEqual(kod, 1)
        self.assertEqual(cikti.splitlines(), ["docs/MIMARI.md yok", ".copier-answers.yml yok"])

    def test_ci_yok_bayragi_yalniz_etiket_denetimini_atlar(self) -> None:
        repo = Repo()
        self.addCleanup(repo.kapat)
        yol = "AlparslanSemiz/sablonlar/.github/workflows/"
        repo.yaz(".github/workflows/ci.yml", CI + f"  sir:\n    uses: {yol}python-kontrol.yml@main\n")
        kod, cikti = self.kos(["--repo", str(repo.kok)])
        self.assertEqual(kod, 1)
        self.assertIn("etiketsiz ya da değişebilir", cikti)
        self.assertEqual(self.kos(["--repo", str(repo.kok), "--ci-yok"]), (0, ""))
        repo.sil("docs/MIMARI.md")
        kod, cikti = self.kos(["--repo", str(repo.kok), "--ci-yok"])
        self.assertEqual((kod, cikti), (1, "docs/MIMARI.md yok\n"))

    def test_ci_yok_ortam_degiskeni_bayrak_gibi_calisir(self) -> None:
        repo = Repo()
        self.addCleanup(repo.kapat)
        repo.yaz(".github/workflows/ci.yml", CI + "  sir:\n    uses: AlparslanSemiz/sablonlar/.github/workflows/x.yml@main\n")
        with mock.patch.dict(os.environ, {"CI_YOK": "1"}):
            self.assertEqual(self.kos(["--repo", str(repo.kok)]), (0, ""))
        with mock.patch.dict(os.environ, {"CI_YOK": "0"}):
            self.assertEqual(self.kos(["--repo", str(repo.kok)])[0], 1)

    def test_olmayan_repo(self) -> None:
        kod, cikti = self.kos(["--repo", "/olmayan/yol/xyz"])
        self.assertEqual(kod, 1)
        self.assertIn("repo dizini yok", cikti)


class KurallarEsitligiTesti(unittest.TestCase):
    def test_kurallar_jinja_ile_ayni(self) -> None:
        satirlar = KURALLAR_JINJA.read_text(encoding="utf-8").splitlines()
        jinjadaki = tuple(s for s in satirlar if re.match(r"^(1[01]|[1-9])\. ", s))
        self.assertEqual(jinjadaki, md.KURALLAR)
        self.assertEqual(len(md.KURALLAR), 11)

    def test_arac_tablosu_kural_5_ve_8i_araca_baglar(self) -> None:
        metin = KURALLAR_JINJA.read_text(encoding="utf-8")
        self.assertNotIn("elle denetlen", metin.lower())
        self.assertIn("## Araçla denetim", metin)
        tablo = metin.split("## Araçla denetim", 1)[1].split("## Eşikler", 1)[0]
        satirlar = [s for s in tablo.splitlines() if s.startswith("| 5 ") or s.startswith("| 8 ")]
        self.assertEqual(len(satirlar), 2)
        self.assertIn("routes-zod-ister", satirlar[0])
        self.assertIn("protected", satirlar[1])
        self.assertIn("dependency-cruiser", tablo)
        # Tablo satırları kural satırı gibi okunmaz: 11 kural satırı değişmez.
        self.assertEqual(len([s for s in metin.splitlines() if re.match(r"^(1[01]|[1-9])\. ", s)]), 11)


if __name__ == "__main__":
    unittest.main()
