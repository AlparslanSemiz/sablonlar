"""betikler/gorev.py birim testleri (stdlib unittest; alt süreç çağrıları sahte çalıştırıcıyla)."""

import contextlib
import io
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gorev  # noqa: E402

KOK = Path(__file__).resolve().parent.parent


class Sahte:
    """Çağrıları kaydeder; `yanit(argv)` ile belirli komutlara çıkış kodu/çıktı verilir."""

    def __init__(self, yanit=None):
        self.cagrilar = []
        self.yanit = yanit or (lambda argv: (0, ""))

    def __call__(self, argv, **kw):
        self.cagrilar.append((list(argv), kw))
        kod, cikti = self.yanit(argv)
        return subprocess.CompletedProcess(argv, kod, cikti, None)

    def komutlar(self):
        return [" ".join(a) for a, _ in self.cagrilar]


def kombinasyon_dizini(tmp: Path, dosyalar: dict) -> Path:
    d = tmp / "betikler" / "kombinasyonlar"
    d.mkdir(parents=True)
    for ad, metin in dosyalar.items():
        (d / f"{ad}.yml").write_text(metin, encoding="utf-8")
    return tmp


class KombinasyonTest(unittest.TestCase):
    def test_yigin_seviye_tirnakli_ve_tirnaksiz(self):
        with tempfile.TemporaryDirectory() as t:
            kok = kombinasyon_dizini(Path(t), {"a": "# yorum\nyigin: python-cli\nseviye: 'urun'\n"})
            self.assertEqual(gorev.yigin_seviye(kok / "betikler/kombinasyonlar/a.yml"), ("python-cli", "urun"))

    def test_matris_ve_eksik_alan(self):
        with tempfile.TemporaryDirectory() as t:
            kok = kombinasyon_dizini(Path(t), {"b": "yigin: vite-react\nseviye: prototip\n"})
            self.assertEqual(
                gorev.kombinasyon_matrisi(kok),
                {"include": [{"ad": "b", "yigin": "vite-react", "seviye": "prototip"}]},
            )
            (kok / "betikler/kombinasyonlar/c.yml").write_text("yigin: x\n", encoding="utf-8")
            with self.assertRaises(gorev.Hata):
                gorev.kombinasyon_matrisi(kok)

    def test_gercek_kombinasyonlar_okunur(self):
        m = gorev.kombinasyon_matrisi(KOK)["include"]
        self.assertTrue(m)
        for s in m:
            self.assertIn(s["yigin"], gorev.YIGINLAR)
            self.assertIn(s["seviye"], gorev.SEVIYELER)

    def test_secim_bilinmeyen_ad(self):
        with tempfile.TemporaryDirectory() as t:
            kok = kombinasyon_dizini(Path(t), {"a": "yigin: python-cli\nseviye: urun\n"})
            self.assertEqual([d.stem for d in gorev.kombinasyon_secimi(kok, "a")], ["a"])
            with self.assertRaises(gorev.Hata):
                gorev.kombinasyon_secimi(kok, "yok")

    def test_urun_komutu(self):
        self.assertEqual(gorev.urun_komutu("vite-react", "kontrol"), ["npm", "run", "kontrol"])
        self.assertEqual(gorev.urun_komutu("python-cli", "kontrol")[:3], ["uv", "run", "python"])
        self.assertEqual(gorev.urun_komutu("godot-oyun", "kontrol")[:3], ["uv", "run", "python"])

    def test_copier_ve_ci_surumu_okunur(self):
        self.assertRegex(gorev.copier_surumu(KOK), r"^\d+\.\d+\.\d+$")
        self.assertRegex(gorev.ci_surum_oku(KOK), r"^v\d+\.\d+\.\d+$")


class MatrisDaraltTest(unittest.TestCase):
    MATRIS = {
        "include": [
            {"ad": "astro-site-urun", "yigin": "astro-site", "seviye": "urun"},
            {"ad": "hono-ssr-urun", "yigin": "hono-ssr", "seviye": "urun"},
            {"ad": "python-cli-cekirdek", "yigin": "python-cli", "seviye": "cekirdek"},
        ]
    }

    def adlar(self, dosyalar):
        return [s["ad"] for s in gorev.matris_daralt(self.MATRIS, dosyalar)["include"]]

    def test_yalniz_degisen_yigin(self):
        self.assertEqual(self.adlar(["yigin/hono-ssr/src/a.ts", "README.md"]), ["hono-ssr-urun"])

    def test_cekirdek_dizini_python_cli_sayilir(self):
        self.assertEqual(self.adlar(["yigin/cekirdek/pyproject.toml.jinja"]), ["python-cli-cekirdek"])

    def test_kombinasyon_dosyasi_yalniz_kendini_secer(self):
        self.assertEqual(self.adlar(["betikler/kombinasyonlar/astro-site-urun.yml"]), ["astro-site-urun"])

    def test_ortak_ve_bilinmeyen_dosya_hepsini_kosar(self):
        for dosya in ("ortak/esikler.toml", "copier.yml", "betikler/gorev.py", ".github/workflows/ci.yml", "yigin/x.md"):
            self.assertEqual(len(self.adlar(["yigin/hono-ssr/a", dosya])), 3, dosya)

    def test_yalniz_belge_bos_matris_ve_ci_kosulu_metni(self):
        bos = gorev.matris_daralt(self.MATRIS, ["README.md", "docs/a/b.md", "CHANGELOG.md", "LICENSE"])
        # ci.yml `uret` işi bu metne karşı atlanır; biçim değişirse koşul da değişmeli.
        self.assertEqual(json.dumps(bos, ensure_ascii=False), '{"include": []}')
        self.assertIn("""!= '{"include": []}'""", (KOK / ".github/workflows/ci.yml").read_text(encoding="utf-8"))

    def test_e2e_gerekli_yalniz_e2e_kombinasyonu_matristeyse(self):
        self.assertTrue(gorev.e2e_gerekli(self.MATRIS))
        self.assertTrue(gorev.e2e_gerekli(gorev.matris_daralt(self.MATRIS, ["yigin/astro-site/a"])))
        self.assertFalse(gorev.e2e_gerekli(gorev.matris_daralt(self.MATRIS, ["yigin/cekirdek/a"])))
        self.assertFalse(gorev.e2e_gerekli({"include": []}))

    def test_bos_fark_hepsini_kosar(self):
        self.assertEqual(len(self.adlar([])), 3)

    def test_degisen_dosyalar_git_hatasinda_bos(self):
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(gorev.degisen_dosyalar("yok-boyle-ref", Path(t)), [])

    def test_gercek_matriste_her_yigin_dizini_bir_kombinasyon_secer(self):
        m = gorev.kombinasyon_matrisi(KOK)
        for dizin in sorted(p.name for p in (KOK / "yigin").iterdir() if p.is_dir()):
            self.assertTrue(gorev.matris_daralt(m, [f"yigin/{dizin}/x"])["include"], dizin)


class KontrolTest(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.kok = kombinasyon_dizini(
            Path(self.t.name),
            {"a": "yigin: python-cli\nseviye: urun\n", "b": "yigin: vite-react\nseviye: prototip\n"},
        )

    def test_ortak_test_komutlari_ve_ilk_kirmizida_durur(self):
        sahte = Sahte()
        self.assertEqual(gorev.ortak_test(sahte, self.kok), 0)
        k = sahte.komutlar()
        self.assertTrue(k[0].startswith("node --test"))
        self.assertIn("unittest discover -s ortak/betikler", k[1])
        self.assertIn("kapi_ek.py kalinti", k[2])
        kirmizi = Sahte(lambda argv: (3, ""))
        self.assertEqual(gorev.ortak_test(kirmizi, self.kok), 3)
        self.assertEqual(len(kirmizi.cagrilar), 1)

    def test_kontrol_butun_kombinasyonlari_dener(self):
        sahte = Sahte()
        self.assertEqual(gorev.kontrol(sahte, j=2, kok=self.kok), 0)
        dene = [k for k in sahte.komutlar() if " dene " in k]
        self.assertEqual(len(dene), 2)
        self.assertTrue(any("dene python-cli urun --veri-dosyasi" in k for k in dene))
        self.assertTrue(any("dene vite-react prototip --veri-dosyasi" in k for k in dene))

    def test_kombinasyon_secimi_tek_kombinasyon(self):
        sahte = Sahte()
        self.assertEqual(gorev.kontrol(sahte, ad="b", kok=self.kok), 0)
        dene = [k for k in sahte.komutlar() if " dene " in k]
        self.assertEqual(len(dene), 1)
        self.assertIn("vite-react", dene[0])

    def test_kirmizi_kombinasyon_kodu_dondurur(self):
        sahte = Sahte(lambda argv: (1, "") if "dene" in argv and "python-cli" in argv else (0, ""))
        with contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(gorev.kontrol(sahte, kok=self.kok), 1)

    def test_ortak_test_kirmizisi_kombinasyonlara_gecmez(self):
        sahte = Sahte(lambda argv: (1, ""))
        self.assertEqual(gorev.kontrol(sahte, kok=self.kok), 1)
        self.assertFalse([k for k in sahte.komutlar() if " dene " in k])


class DenemeTest(unittest.TestCase):
    ENV = {"COPIER": "copier", "ZAMAN_ASIMI": "5"}

    def deneme(self, yigin="vite-react", seviye="urun", adimlar="uret,kur,kontrol", yanit=None, **kw):
        sahte = Sahte(yanit)
        d = gorev.Deneme(yigin, seviye, kos=sahte, adimlar=adimlar, env=self.ENV, yaz=lambda s: None, **kw)
        self.addCleanup(d.temizle)
        return d, sahte

    def test_bilinmeyen_yigin_ve_seviye(self):
        with self.assertRaises(gorev.Hata):
            gorev.Deneme("yok", "urun", kos=Sahte(), env=self.ENV)
        with self.assertRaises(gorev.Hata):
            gorev.Deneme("python-cli", "yok", kos=Sahte(), env=self.ENV)

    def test_veri_dosyasi_yigin_uyumsuzlugu(self):
        with tempfile.TemporaryDirectory() as t:
            dosya = Path(t) / "k.yml"
            dosya.write_text("yigin: python-cli\nseviye: urun\n", encoding="utf-8")
            with self.assertRaises(gorev.Hata):
                gorev.Deneme("vite-react", "urun", kos=Sahte(), veri_dosyasi=dosya, env=self.ENV)
            d, _ = self.deneme(yigin="python-cli", veri_dosyasi=dosya)
            self.assertEqual(d.veri[0], "--data-file")

    def test_adim_secimi_ve_komutlar(self):
        d, sahte = self.deneme(adimlar="uret")
        # sahte copier answers dosyası üretmez: üretim adımı hata verir, sonraki adımlar koşmaz
        with self.assertRaisesRegex(gorev.Hata, "copier-answers"):
            d.calistir()
        k = sahte.komutlar()
        self.assertTrue(any(c.startswith("copier copy --vcs-ref v0.0.1") for c in k))
        self.assertFalse(any("npm ci" in c for c in k))

    def test_kur_ve_kontrol_yigina_gore(self):
        for yigin, kontrol in (
            ("python-cli", "uv run python -m scripts.gorev kontrol"),
            ("hono-workers", "npm run kontrol"),
        ):
            d, sahte = self.deneme(yigin=yigin)
            d.urun.mkdir(parents=True)
            d.kur()
            d.kontrol()
            k = sahte.komutlar()
            self.assertEqual("uv sync --locked -q" in k, yigin == "python-cli")
            self.assertIn("npm ci --ignore-scripts --silent", k)
            self.assertEqual(k[-1], kontrol)

    def test_godot_kur_npm_yok_gut_var(self):
        d, sahte = self.deneme(yigin="godot-oyun", seviye="prototip")
        d.urun.mkdir(parents=True)
        d.kur()
        k = sahte.komutlar()
        self.assertIn("uv sync --locked -q", k)
        self.assertIn("uv run python -m scripts.gorev gut-kur", k)
        self.assertFalse(any(c.startswith("npm") for c in k))

    def test_godot_lonca_kipi_iskelet_kokunden_kosar(self):
        d, sahte = self.deneme(yigin="godot-oyun", seviye="prototip", veri=["--data", "yer=lonca"])
        d.urun.mkdir(parents=True)
        d.kur()
        d.kontrol()
        kok = d.tmp / "lonca"
        self.assertEqual(d.urun, kok / "urunler" / "urun")
        self.assertTrue((kok / "pyproject.toml").is_file())
        self.assertFalse((d.urun / "pyproject.toml").exists())
        self.assertIn("uv run python -m urunler.urun.arac kontrol", sahte.komutlar())
        self.assertNotIn("uv sync --locked -q", sahte.komutlar())
        self.assertEqual({kw["cwd"] for _, kw in sahte.cagrilar}, {kok})

    def test_godot_yoksa_acik_atlandi_mesaji_ve_ortam(self):
        yazilan = []
        sahte = Sahte()
        env = {**self.ENV, "PATH": "/var/empty"}
        d = gorev.Deneme("godot-oyun", "prototip", kos=sahte, env=env, yaz=yazilan.append)
        self.addCleanup(d.temizle)
        d.urun.mkdir(parents=True)
        d.kontrol()
        self.assertTrue(any(s.startswith("atlandı: godot yok") for s in yazilan))
        argv, kw = sahte.cagrilar[-1]
        self.assertEqual(" ".join(argv), "uv run python -m scripts.gorev kontrol")
        self.assertEqual(kw["env"], {"GODOT_YOKSA_ATLA": "1"})

    def test_godot_varsa_export_ve_yayin_reddi_kosar(self):
        def yanit(argv):
            if argv[-1] == "yayinla":
                return 1, "HATA: itch hedefi yer tutucu: x"
            return 0, ""

        d, sahte = self.deneme(yigin="godot-oyun", seviye="prototip", yanit=yanit)
        d.env["GODOT"] = "/yok/godot"
        for kanal in ("linux", "windows", "web"):
            (d.urun / "build" / kanal).mkdir(parents=True)
            (d.urun / "build" / kanal / "oyun").write_text("x")
        d.kontrol()
        k = sahte.komutlar()
        self.assertEqual(k[-3:], [
            "uv run python -m scripts.gorev kontrol", "uv run python -m scripts.gorev paket linux windows web",
            "uv run python -m scripts.gorev yayinla",
        ])  # fmt: skip
        self.assertNotIn("--onayla", " ".join(k))

    def test_e2e_yalniz_vite_ve_astro(self):
        d, _ = self.deneme(yigin="python-cli")
        with self.assertRaises(gorev.Hata):
            d.e2e()
        d, sahte = self.deneme(yigin="astro-site")
        d.urun.mkdir(parents=True)
        d.e2e()
        self.assertEqual(sahte.komutlar(), ["npx playwright install chromium", "npm run e2e"])

    def test_kirilmayan_kapi_hata(self):
        with tempfile.TemporaryDirectory() as t:
            kir = Path(t)
            (kir / "vite-react.py").write_text("", encoding="utf-8")

            def yanit(argv):
                if argv[:3] == [sys.executable, str(kir / "vite-react.py"), "liste"]:
                    return 0, "bozuk|npm run lint|HATA_X\n"
                return 0, ""  # kapı komutu 0 döner -> kırılmadı

            d, _ = self.deneme(yanit=yanit)
            d.kir_dizini = kir
            with self.assertRaisesRegex(gorev.Hata, "kırılmadı"):
                d.kapi_kir()

    def test_kir_basarili_akis_geri_alir(self):
        with tempfile.TemporaryDirectory() as t:
            kir = Path(t)
            (kir / "vite-react.py").write_text("", encoding="utf-8")
            durum = {"cagri": 0}

            def yanit(argv):
                if argv[:3] == [sys.executable, str(kir / "vite-react.py"), "liste"]:
                    return 0, "bozuk|npm run lint|KIRMIZI \\d+\n"
                if argv[:2] == ["bash", "-c"]:
                    durum["cagri"] += 1
                    return (1, "x KIRMIZI 42") if durum["cagri"] == 1 else (0, "ok")
                if "rev-parse" in argv:
                    return 0, argv[2] + "\n"
                return 0, ""

            d, sahte = self.deneme(yanit=yanit)
            d.urun.mkdir(parents=True)
            d.kir_dizini = kir
            d.kapi_kir()
            k = sahte.komutlar()
            self.assertTrue(any("uygula bozuk" in c for c in k))
            self.assertTrue(any("restore --worktree --source=HEAD" in c for c in k))
            self.assertEqual(durum["cagri"], 2)

    def test_kir_regex_eslesmezse_hata(self):
        with tempfile.TemporaryDirectory() as t:
            kir = Path(t)
            (kir / "vite-react.py").write_text("", encoding="utf-8")

            def yanit(argv):
                if "liste" in argv:
                    return 0, "bozuk|npm run lint|BEKLENEN\n"
                return (1, "baska cikti") if argv[:2] == ["bash", "-c"] else (0, "")

            d, _ = self.deneme(yanit=yanit)
            d.kir_dizini = kir
            with self.assertRaisesRegex(gorev.Hata, "beklenen çıktıyı vermedi"):
                d.kir_betigi(kir / "vite-react.py")

    def test_kir_prototipte_atlanir(self):
        d, sahte = self.deneme(seviye="prototip")
        d.kapi_kir()
        self.assertEqual(sahte.cagrilar, [])

    def test_regex_zorunlu(self):
        with tempfile.TemporaryDirectory() as t:
            kir = Path(t)
            d, _ = self.deneme(yanit=lambda a: (0, "ad|komut|\n") if "liste" in a else (0, ""))
            with self.assertRaisesRegex(gorev.Hata, "regex zorunlu"):
                d.kir_betigi(kir / "vite-react.py")

    def test_isaret_taramasi(self):
        with tempfile.TemporaryDirectory() as t:
            dizin = Path(t)
            (dizin / "a.txt").write_text("temiz\n", encoding="utf-8")
            self.assertFalse(gorev.isaret_var_mi(dizin))
            (dizin / "b.txt").write_text("x\n<<<<<<< HEAD\n", encoding="utf-8")
            self.assertTrue(gorev.isaret_var_mi(dizin))
            (dizin / "b.txt").unlink()
            (dizin / "c.rej").write_text("", encoding="utf-8")
            self.assertTrue(gorev.isaret_var_mi(dizin))

    def test_answers_anahtar_silme(self):
        d, _ = self.deneme()
        d.urun.mkdir(parents=True)
        yol = d.urun / ".copier-answers.yml"
        yol.write_text("_commit: v0.0.1\nad: x\nprofiller:\n- llm\nseviye: urun\n", encoding="utf-8")
        self.assertEqual(d._answers_anahtar_sil(), ["profiller"])
        self.assertEqual(yol.read_text(encoding="utf-8"), "_commit: v0.0.1\nad: x\nseviye: urun\n")

    def test_onceki_atlama_nedenleri(self):
        d, _ = self.deneme(yanit=lambda a: (1, ""))
        self.assertIn("etiket yok", d._onceki_atla_nedeni("", "v0.5.0"))
        self.assertIn("eşit", d._onceki_atla_nedeni("v0.5.0", "v0.5.0"))
        self.assertIn("yığını yok", d._onceki_atla_nedeni("v0.4.0", "v0.5.0"))


class CliTest(unittest.TestCase):
    def test_kombinasyonlar_json(self):
        tampon = io.StringIO()
        with contextlib.redirect_stdout(tampon):
            self.assertEqual(gorev.main(["kombinasyonlar", "--json"], Sahte()), 0)
        self.assertIn("include", json.loads(tampon.getvalue()))

    def test_kontrol_bilinmeyen_kombinasyon(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(gorev.main(["kontrol", "--kombinasyon", "yok-boyle"], Sahte()), 1)


class KirYorumlayiciTest(unittest.TestCase):
    """K36: kapı kırma betikleri yalnız Python'dur; .sh betiği reddedilir ve aranmaz."""

    ENV = DenemeTest.ENV
    deneme = DenemeTest.deneme

    def test_yalniz_python_yorumlayici(self):
        self.assertEqual(gorev.kir_yorumlayici(Path("hono-ssr.py")), [sys.executable])
        with self.assertRaises(gorev.Hata):
            gorev.kir_yorumlayici(Path("hono-workers.sh"))
        self.assertEqual(gorev.KIR_UZANTILARI, (".py",))

    def test_py_ana_ve_eklenti_betikleri_bulunur_sh_aranmaz(self):
        with tempfile.TemporaryDirectory() as t:
            kir = Path(t)
            for ad in ("hono-ssr.py", "hono-ssr.mimari.py", "ortak.kalinti.py", "hono-ssr.eski.sh", "notlar.txt"):
                (kir / ad).write_text("", encoding="utf-8")
            calisan = []

            def yanit(argv):
                calisan.append(Path(argv[1]).name)
                return 0, ""

            d, _ = self.deneme(yigin="hono-ssr", yanit=yanit)
            d.kir_dizini = kir
            d.kapi_kir()
            self.assertEqual(calisan, ["hono-ssr.py", "hono-ssr.mimari.py", "ortak.kalinti.py"])


class KirSenaryoListesiTest(unittest.TestCase):
    """Senaryo listesi korunur: her kombinasyonun cevaplarıyla her kir betiğinin `liste` çıktısı altın dosyayla aynı.

    Altın dosya (betikler/kir_liste_altin.json) .sh -> .py taşımasından önce eski betiklerden üretildi; senaryo
    eklemek ya da çıkarmak bilinçli bir değişikliktir ve altın dosyada da görünür.
    """

    def test_liste_altin_ile_ayni(self):
        altin = json.loads((KOK / "betikler" / "kir_liste_altin.json").read_text(encoding="utf-8"))["kombinasyonlar"]
        kir = KOK / "betikler" / "kir"
        self.assertEqual(sorted(altin), sorted(d.stem for d in gorev.kombinasyon_dosyalari()))
        for ad, veri in altin.items():
            yigin = gorev.anahtar_oku(veri["cevaplar"], "yigin")
            with tempfile.TemporaryDirectory() as t:
                (Path(t) / ".copier-answers.yml").write_text(veri["cevaplar"], encoding="utf-8")
                bulunan = {}
                for betik in sorted(kir.glob("*.py")):
                    if not (betik.stem == yigin or betik.stem.startswith((f"{yigin}.", "ortak."))):
                        continue
                    r = subprocess.run([sys.executable, str(betik), "liste", t], capture_output=True, text=True)
                    self.assertEqual(r.returncode, 0, f"{ad} {betik.name}: {r.stderr}")
                    if r.stdout:
                        bulunan[betik.stem] = r.stdout.splitlines()
            self.assertEqual(bulunan, veri["liste"], ad)


class DepoTemizligiTest(unittest.TestCase):
    """K36: depoda ve üretilen ürünlerde Makefile ve shell betiği yok; istisna listesi boş."""

    ISTISNA_ONEKLERI: tuple[str, ...] = ()

    def izlenen(self):
        cikti = subprocess.run(
            ["git", "-C", str(KOK), "ls-files", "--cached", "--others", "--exclude-standard"],
            capture_output=True, text=True, check=True,
        )  # fmt: skip
        return [p for p in cikti.stdout.splitlines() if (KOK / p).exists()]

    def test_istisna_listesi_bos(self):
        self.assertEqual(self.ISTISNA_ONEKLERI, ())

    def test_makefile_yok(self):
        bulunan = [p for p in self.izlenen() if Path(p).name.startswith("Makefile") or p.endswith(".mk")]
        self.assertEqual(bulunan, [])

    def test_hic_sh_yok(self):
        bulunan = [
            p
            for p in self.izlenen()
            if Path(p).name.removesuffix(".jinja").endswith((".sh", ".bash", ".zsh"))
        ]
        self.assertEqual(bulunan, [])

    def test_is_akislarinda_cok_satirli_run_yok(self):
        """CI'da yalnız tek satır çağrı: `run: |` / `run: >` blokları Python görevine taşınır."""
        bulunan = []
        for p in self.izlenen():
            if "/.github/workflows/" in f"/{p}" and p.endswith((".yml", ".yml.jinja", ".yaml")):
                for n, satir in enumerate((KOK / p).read_text(encoding="utf-8").splitlines(), 1):
                    if satir.strip().startswith(("run: |", "run: >")):
                        bulunan.append(f"{p}:{n}")
        self.assertEqual(bulunan, [])


if __name__ == "__main__":
    unittest.main()


class CokluKombinasyon(unittest.TestCase):
    def test_tekrarlanan_kombinasyon_hepsini_secer(self):
        hepsi = gorev.kombinasyon_dosyalari(gorev.KOK)
        iki = [hepsi[0].stem, hepsi[-1].stem]
        self.assertEqual([d.stem for d in gorev.kombinasyon_secimi(gorev.KOK, iki)], sorted(iki))

    def test_bilinmeyen_ad_hata(self):
        with self.assertRaises(gorev.Hata):
            gorev.kombinasyon_secimi(gorev.KOK, ["yok-boyle"])
