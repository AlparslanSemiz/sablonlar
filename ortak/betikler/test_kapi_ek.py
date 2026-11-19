"""kapi_ek testleri: cakisma kalintisi kapisi (dogru pozitif ve yanlis pozitif yonu).

Cakisma isaretleri bu kaynakta satir basinda yazilmaz: dize birlestirmeyle uretilir.
Calistirma: python3 -m unittest discover -s ortak/betikler -p 'test_*.py'
"""

import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import check_gates
import kapi_ek

HERE = Path(__file__).resolve().parent
SOL = "<" * 7
SAG = ">" * 7
ORTA = "=" * 7
BIRLESIK = f"a\n{SOL} HEAD\nx\n{ORTA}\ny\n{SAG} dal\nb\n"


class KalintiTest(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo, ignore_errors=True)

    def yaz(self, ad: str, metin: str | bytes) -> Path:
        yol = self.repo / ad
        yol.parent.mkdir(parents=True, exist_ok=True)
        if isinstance(metin, bytes):
            yol.write_bytes(metin)
        else:
            yol.write_text(metin, encoding="utf-8")
        return yol

    def bulgu(self) -> list[str]:
        return kapi_ek.kalinti_denetle(self.repo)

    def test_temiz_depo(self) -> None:
        self.yaz("a.py", "x = 1\n")
        self.assertEqual(self.bulgu(), [])

    def test_uc_isaret_yakalanir(self) -> None:
        self.yaz("src/a.ts", BIRLESIK)
        bulgu = self.bulgu()
        self.assertEqual(len(bulgu), 3)
        self.assertIn("src/a.ts:2:", bulgu[0])
        self.assertIn("src/a.ts:6:", bulgu[2])

    def test_isaret_satir_sonu_ve_crlf(self) -> None:
        self.yaz("a.txt", f"{SOL}\r\n{ORTA}\r\n{SAG}")
        self.assertEqual(len(self.bulgu()), 3)

    def test_rej_ve_orig_dosyalari(self) -> None:
        self.yaz("src/a.ts.rej", "x\n")
        self.yaz("b.orig", "")
        bulgu = self.bulgu()
        self.assertEqual(len(bulgu), 2)
        self.assertTrue(any("a.ts.rej" in b for b in bulgu))
        self.assertTrue(any("b.orig" in b for b in bulgu))

    def test_jinja_dosyasi_isaret_tasirsa_yakalanir_ad_dislamasi_yok(self) -> None:
        self.yaz("a.md.jinja", BIRLESIK)
        self.assertEqual(len(self.bulgu()), 3)

    def test_yanlis_pozitif_setext_baslik(self) -> None:
        self.yaz("a.md", "Baslik\n===\n\nBaslik iki\n========\n\nYedi\n" + ORTA + "x\n")
        self.assertEqual(self.bulgu(), [])

    def test_yanlis_pozitif_satir_ici_ve_bosluk_kuyrugu(self) -> None:
        self.yaz("a.txt", f"x {SOL} y\n a = {ORTA}\n{ORTA} x\n{SOL}<\n{SAG}>\n{ORTA}=\n")
        self.assertEqual(self.bulgu(), [])

    def test_yanlis_pozitif_jinja_dosyasi(self) -> None:
        self.yaz("a.py.jinja", "{% if x %}\nA = 1\n{% endif %}\n{{ ad }} {# not #}\n")
        self.assertEqual(self.bulgu(), [])

    def test_urun_dizinleri_taranmaz(self) -> None:
        for d in ("node_modules/p", ".git", ".venv/lib", "dist"):
            self.yaz(f"{d}/x.txt", BIRLESIK)
            self.yaz(f"{d}/y.rej", "")
        self.assertEqual(self.bulgu(), [])

    def test_ikili_dosya_atlanir(self) -> None:
        self.yaz("a.bin", b"\0\1" + BIRLESIK.encode())
        self.assertEqual(self.bulgu(), [])

    def test_verilen_dosyalar(self) -> None:
        temiz = self.yaz("t.txt", "x\n")
        kirli = self.yaz("k.txt", BIRLESIK)
        dislanan = self.yaz("node_modules/n.txt", BIRLESIK)
        self.assertEqual(kapi_ek.kalinti_denetle(self.repo, [temiz]), [])
        self.assertEqual(len(kapi_ek.kalinti_denetle(self.repo, [kirli])), 3)
        self.assertEqual(kapi_ek.kalinti_denetle(self.repo, [dislanan]), [])
        self.assertEqual(kapi_ek.kalinti_denetle(self.repo, [self.repo / "yok.txt"]), [])

    def test_ek_denetle_kalinti_verir(self) -> None:
        self.yaz("k.txt", BIRLESIK)
        self.assertEqual(len(kapi_ek.ek_denetle(self.repo, {}, "python-cli", "urun")), 3)


KONTROL_VITE = "node scripts/kontrol.ts kapi build build:tek boyut"
KONTROL_HONO = "npm run kapi && npm run test && npm run boyut"
HONO_BOYUT = "node scripts/worker-boyutu.mjs --sinir 200"
ESIK_BOYUT = {"paket_kb": 120, "worker_kb": 200}


def size_limit(limit: object = "120 kB", ad: str = "dist-tek", yol: object = None) -> list[object]:
    """Temiz .size-limit.json: dist + (ad, yol) girdisi; limit dist-tek'e uygulanir."""
    return [
        {"name": "dist", "path": "dist/**/*", "gzip": True, "limit": "120 kB"},
        {"name": ad, "path": yol or "dist-tek/index.html", "gzip": True, "limit": limit},
    ]


class BoyutTest(unittest.TestCase):
    """Paket boyutu butcesi: vite-react .size-limit.json, hono scripts.boyut (--sinir)."""

    def setUp(self) -> None:
        self.repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo, ignore_errors=True)

    def vite(self, girdiler: object = None, **scripts: str) -> None:
        betikler = {"kontrol": KONTROL_VITE, "boyut": "size-limit", **scripts}
        (self.repo / "package.json").write_text(json.dumps({"scripts": betikler}), encoding="utf-8")
        if girdiler is not False:
            (self.repo / ".size-limit.json").write_text(
                json.dumps(size_limit() if girdiler is None else girdiler), encoding="utf-8"
            )

    def hono(self, **scripts: str) -> None:
        betikler = {"kontrol": KONTROL_HONO, "boyut": HONO_BOYUT, **scripts}
        (self.repo / "package.json").write_text(json.dumps({"scripts": betikler}), encoding="utf-8")

    def bulgu(self, yigin: str, esik: dict[str, int] | None = None) -> list[str]:
        return kapi_ek.boyut_denetle(self.repo, ESIK_BOYUT if esik is None else esik, yigin)

    def test_vite_temiz(self) -> None:
        self.vite()
        self.assertEqual(self.bulgu("vite-react"), [])

    def test_vite_limit_gevsetme(self) -> None:
        self.vite(size_limit("500 kB"))
        bulgu = self.bulgu("vite-react")
        self.assertEqual(len(bulgu), 1)
        self.assertIn("500 kB > paket_kb 120 kB", bulgu[0])

    def test_vite_limit_birimleri(self) -> None:
        for limit, tamam in (
            ("120 kB", True),
            ("120kb", True),
            ("120000 B", True),
            (120000, True),
            ("0.1 MB", True),
            ("121 kB", False),
            ("120 KiB", False),
            ("1 MB", False),
            (120001, False),
        ):
            with self.subTest(limit=limit):
                self.vite(size_limit(limit))
                self.assertEqual(self.bulgu("vite-react") == [], tamam)

    def test_vite_limit_yok_ya_da_anlasilmiyor(self) -> None:
        for limit in (None, "cok", "", True, "12 parsek"):
            with self.subTest(limit=limit):
                self.vite(size_limit(limit))
                self.assertIn("limiti yok ya da anlasilmiyor", "\n".join(self.bulgu("vite-react")))

    def test_vite_dist_tek_kapsanmiyor(self) -> None:
        self.vite(size_limit(ad="baska", yol="dist/index.html"))
        self.assertEqual(self.bulgu("vite-react"), [".size-limit.json: dist-tek kapsanmiyor"])

    def test_vite_dist_kapsanmiyor(self) -> None:
        self.vite([{"name": "t", "path": ["./dist-tek/index.html"], "limit": "120 kB"}])
        self.assertEqual(self.bulgu("vite-react"), [".size-limit.json: dist kapsanmiyor"])

    def test_vite_yol_listesi_dist_ve_dist_tek(self) -> None:
        self.vite([{"path": ["dist/**/*", "./dist-tek/index.html"], "limit": "120 kB"}])
        self.assertEqual(self.bulgu("vite-react"), [])

    def test_vite_size_limit_dosyasi_yok_ya_da_bozuk(self) -> None:
        self.vite(False)
        self.assertIn("yok ya da okunamadi", self.bulgu("vite-react")[0])
        (self.repo / ".size-limit.json").write_text("{bozuk", encoding="utf-8")
        self.assertIn("yok ya da okunamadi", self.bulgu("vite-react")[0])

    def test_vite_kontrol_boyutu_cagirmiyor(self) -> None:
        self.vite(kontrol="npm run kapi && npm run build && npm run build:tek")
        self.assertEqual(
            self.bulgu("vite-react"), ["package.json: scripts.kontrol 'boyut' kapisini cagirmiyor"]
        )

    def test_kontrol_kapilari_iki_bicim(self) -> None:
        self.assertEqual(
            kapi_ek.kontrol_kapilari("node scripts/kontrol.ts kapi iz tipler:kontrol boyut"),
            ["kapi", "iz", "tipler:kontrol", "boyut"],
        )
        self.assertEqual(kapi_ek.kontrol_kapilari(KONTROL_HONO), ["kapi", "test", "boyut"])
        self.vite(kontrol="node scripts/kontrol.ts kapi build build:tek boyut-degil")
        self.assertIn("'boyut' kapisini cagirmiyor", self.bulgu("vite-react")[0])

    def test_vite_boyut_betigi_size_limit_degil(self) -> None:
        self.vite(boyut="echo ok")
        self.assertEqual(
            self.bulgu("vite-react"), ["package.json: scripts.boyut size-limit kosmuyor"]
        )

    def test_hono_temiz(self) -> None:
        self.hono()
        self.assertEqual(self.bulgu("hono-workers"), [])

    def test_hono_sinir_buyutme(self) -> None:
        self.hono(boyut="node scripts/worker-boyutu.mjs --sinir 250")
        self.assertEqual(
            self.bulgu("hono-workers"),
            ["package.json: scripts.boyut --sinir 250 > worker_kb 200 kB"],
        )

    def test_hono_sinir_bicimleri(self) -> None:
        for boyut, tamam in (
            ("node scripts/worker-boyutu.mjs --sinir=200", True),
            ("node scripts/worker-boyutu.mjs --sinir 199.5", True),
            ("node scripts/worker-boyutu.mjs --sinir 200 --json", True),
            ("node scripts/worker-boyutu.mjs --sinir 2000", False),
            ("node scripts/worker-boyutu.mjs --sinir 200.5", False),
            ("node scripts/worker-boyutu.mjs", False),
            ("node scripts/worker-boyutu.mjs --sinir yok", False),
        ):
            with self.subTest(boyut=boyut):
                self.hono(boyut=boyut)
                self.assertEqual(self.bulgu("hono-workers") == [], tamam)

    def test_hono_betik_worker_boyutu_degil(self) -> None:
        self.hono(boyut="echo --sinir 100")
        self.assertEqual(
            self.bulgu("hono-workers"),
            ["package.json: scripts.boyut worker-boyutu.mjs kullanmiyor"],
        )

    def test_hono_kontrol_boyutu_cagirmiyor(self) -> None:
        self.hono(kontrol="npm run kapi && npm run test")
        self.assertIn("'boyut' kapisini cagirmiyor", self.bulgu("hono-workers")[0])

    def test_hono_boyut_betigi_silinmis(self) -> None:
        (self.repo / "package.json").write_text(
            json.dumps({"scripts": {"kontrol": KONTROL_HONO}}), encoding="utf-8"
        )
        bulgu = self.bulgu("hono-workers")
        self.assertIn("package.json: scripts.boyut worker-boyutu.mjs kullanmiyor", bulgu)
        self.assertIn("package.json: scripts.boyut --sinir vermiyor", bulgu)

    def test_diger_yiginlar_boyut_istemez(self) -> None:
        for yigin in ("python-cli", "astro-site"):
            self.assertEqual(self.bulgu(yigin), [])

    def test_esik_anahtari_yoksa_eski_urun_atlanir(self) -> None:
        self.vite(False)
        (self.repo / "package.json").write_text('{"scripts": {}}', encoding="utf-8")
        self.assertEqual(self.bulgu("vite-react", {}), [])
        self.assertEqual(self.bulgu("hono-workers", {}), [])

    def test_boyut_yapilandirmasi_varken_esik_yoksa_ihlal(self) -> None:
        self.vite()
        self.assertEqual(
            self.bulgu("vite-react", {"worker_kb": 200}),
            [".kapi-esikler.toml: paket_kb yok (boyut kapisi esiksiz)"],
        )
        self.hono()
        self.assertIn("worker_kb yok", self.bulgu("hono-workers", {"paket_kb": 120})[0])

    def test_package_json_yoksa_ya_da_bozuksa(self) -> None:
        self.assertIn("package.json: okunamadi", self.bulgu("hono-workers")[0])
        (self.repo / "package.json").write_text("{", encoding="utf-8")
        self.assertIn("package.json: okunamadi", self.bulgu("vite-react")[0])

    def test_ek_denetle_boyut_ve_kalinti_birlikte_verir(self) -> None:
        self.vite(size_limit("500 kB"))
        (self.repo / "k.txt").write_text(BIRLESIK, encoding="utf-8")
        bulgu = kapi_ek.ek_denetle(self.repo, ESIK_BOYUT, "vite-react", "urun")
        self.assertEqual(len(bulgu), 4)

    def test_check_gates_kirmizi_basar(self) -> None:
        self.vite(size_limit("500 kB"))
        (self.repo / ".copier-answers.yml").write_text(
            "yigin: vite-react\nseviye: urun\n", encoding="utf-8"
        )
        esik = self.repo / "e.toml"
        esik.write_text(
            "dosya_satir = 300\nfonksiyon_satir = 50\nbilissel_karmasiklik = 15\nparametre = 4\n"
            "ic_ice_blok = 3\nkapsama = 80\nmutasyon = 60\ndal_sayisi = 12\nkopya_min_token = 60\n"
            "kopya_min_satir = 6\nkopya_yuzde = 0\npaket_kb = 120\nworker_kb = 200\n",
            encoding="utf-8",
        )
        cikti = io.StringIO()
        with contextlib.redirect_stdout(cikti):
            kod = check_gates.main(["--repo", str(self.repo), "--esikler", str(esik)])
        self.assertEqual(kod, 1)
        self.assertIn("limiti 500 kB > paket_kb 120 kB", cikti.getvalue())
        self.assertIn("KAPI UYUMU KIRMIZI", cikti.getvalue())


class KomutSatiriTest(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.repo, ignore_errors=True)

    def kos(self, *arg: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(  # noqa: S603
            [sys.executable, str(HERE / "kapi_ek.py"), *arg],
            cwd=self.repo,
            capture_output=True,
            text=True,
            check=False,
            env={**os.environ, "PYTHONPATH": str(HERE)},
        )

    def test_temiz_cikis_0(self) -> None:
        (self.repo / "a.txt").write_text("x\n", encoding="utf-8")
        sonuc = self.kos("kalinti")
        self.assertEqual((sonuc.returncode, sonuc.stdout), (0, ""))

    def test_kalinti_cikis_1_ve_mesaj(self) -> None:
        (self.repo / "a.txt").write_text(BIRLESIK, encoding="utf-8")
        sonuc = self.kos("kalinti")
        self.assertEqual(sonuc.returncode, 1)
        self.assertIn("CAKISMA KALINTISI", sonuc.stdout)
        self.assertIn("a.txt:2:", sonuc.stdout)

    def test_dosya_listesi_yalniz_onlari_tarar(self) -> None:
        (self.repo / "a.txt").write_text(BIRLESIK, encoding="utf-8")
        (self.repo / "b.txt").write_text("x\n", encoding="utf-8")
        self.assertEqual(self.kos("kalinti", "b.txt").returncode, 0)
        self.assertEqual(self.kos("kalinti", "a.txt", "b.txt").returncode, 1)

    def test_bilinmeyen_komut_cikis_2(self) -> None:
        self.assertEqual(self.kos("baska").returncode, 2)
        self.assertEqual(self.kos().returncode, 2)


class CheckGatesBaglantiTest(unittest.TestCase):
    def test_calistir_kalinti_bulgusu_verir(self) -> None:
        repo = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, repo, ignore_errors=True)
        (repo / ".copier-answers.yml").write_text(
            "yigin: python-cli\nseviye: urun\n", encoding="utf-8"
        )
        (repo / "x.txt").write_text(BIRLESIK, encoding="utf-8")
        esik = repo / "e.toml"
        esik.write_text(
            "dosya_satir = 300\nfonksiyon_satir = 50\nbilissel_karmasiklik = 15\nparametre = 4\n"
            "ic_ice_blok = 3\nkapsama = 80\nmutasyon = 60\ndal_sayisi = 12\nkopya_min_token = 60\n"
            "kopya_min_satir = 6\nkopya_yuzde = 0\n",
            encoding="utf-8",
        )
        with contextlib.redirect_stdout(io.StringIO()):
            bulgu = check_gates.calistir(repo, esik, None)
        self.assertEqual(len([b for b in bulgu if "cakisma isareti" in b]), 3)


if __name__ == "__main__":
    unittest.main()
