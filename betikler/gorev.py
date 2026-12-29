#!/usr/bin/env python3
"""Kök görev girişi (stdlib Python; Makefile ve uret-ve-dene.sh yerine).

Alt komutlar:
  kontrol [--j 3] [--kombinasyon AD]  ortak testler + her kombinasyonda üret ve dene (paralel)
  ortak-test                          ortak betik testleri (node, unittest, kalıntı kapısı)
  uret YIGIN SEVIYE HEDEF [--ad X]    yalnız üretim (adım uret)
  e2e                                 vite-react, astro-site ve hono-ssr urun kombinasyonlarında Playwright e2e
  kombinasyonlar [--json | --e2e-gerekli] [--degisen-taban REF]
                                      kombinasyon adlarını (ya da CI matrisini) yazdırır; REF verilirse
                                      yalnız REF...HEAD farkının dokunduğu yığınların kombinasyonları
  dene YIGIN SEVIYE [HEDEF] ...       tam akış (eski uret-ve-dene.sh): --adim uret,guncelle,kur,kontrol,e2e,kir,update,eski,onceki

Ortam: COPIER (öntanımlı: uvx copier@<copier.yml'deki sürüm>), KIR_DIZINI, SAKLA, ZAMAN_ASIMI (sn, 600).
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Callable

KOK = Path(__file__).resolve().parent.parent
YIGINLAR = ("hono-workers", "python-cli", "vite-react", "astro-site", "godot-oyun", "ts-kutuphane", "hono-ssr")
PY_YIGINLARI = ("python-cli", "godot-oyun")  # görev girişi uv run python -m scripts.gorev
SEVIYELER = ("prototip", "urun")
VARSAYILAN_ADIMLAR = "uret,kur,kontrol,kir,update,eski,onceki"
PYTEST_SURUM = "9.1.1"  # ortak/iz Python testleri (uvx)
E2E_KOMBINASYONLARI = ("vite-react-urun", "astro-site-urun", "hono-ssr-urun")
E2E_YIGINLARI = ("vite-react", "astro-site", "hono-ssr")
YENI_ANAHTARLAR = ("profiller", "moduller", "alt_alan", "masaustu", "site_sorumlu", "site_adres", "ana_dil", "godot_render", "itch_hedef", "uygulama_kimligi", "web_eslik", "rakip", "kip_secimi")
YENI_DOSYALAR = ("worker-configuration.d.ts", "docs/openapi.json", ".size-limit.json")
GIT_AYAR = [
    "-c", "user.name=sablon test", "-c", "user.email=sablon@example.invalid",
    "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", "-c", "init.defaultBranch=main",
]  # fmt: skip
ISARET_RE = re.compile(r"^(<<<<<<<|>>>>>>>)( |$)|^={7}$", re.M)


KIR_UZANTILARI = (".py",)  # K36: kapı kırma betikleri yalnız Python


def kir_yorumlayici(betik: Path) -> list[str]:
    """Kapı kırma betiğinin yorumlayıcısı (yalnız .py; shell betiği yok)."""
    if betik.suffix != ".py":
        raise Hata(f"kapı kırma betiği Python olmalı: {betik.name}")
    return [sys.executable]


# yer=lonca ürünü tek başına yaşamaz: Lonca'nın kökü (uv ortamı) ve urunler paketi yerine geçen en küçük iskelet.
LONCA_PYPROJECT = """[project]
name = "lonca-iskelet"
version = "0"
requires-python = ">=3.12"

[tool.uv]
package = false

[dependency-groups]
dev = ["pytest==9.2.0"]

[tool.pytest.ini_options]
pythonpath = ["."]
"""


class Hata(Exception):
    """Görevin kırmızı bittiğini bildirir (mesaj kullanıcıya yazılır)."""


class Calistirici:
    """Alt süreç çalıştırıcı; testlerde sahtesi verilir."""

    def __call__(
        self,
        argv: list[str],
        *,
        cwd: Path | None = None,
        zaman_asimi: float | None = None,
        yakala: bool = False,
        env: dict[str, str] | None = None,
        girdi: str | None = None,
    ) -> subprocess.CompletedProcess[str]:
        tam_env = {**os.environ, **env} if env else None
        try:
            return subprocess.run(
                argv, cwd=cwd, timeout=zaman_asimi, env=tam_env, input=girdi, text=True,
                stdout=subprocess.PIPE if yakala else None,
                stderr=subprocess.STDOUT if yakala else None,
                check=False,
            )  # fmt: skip
        except subprocess.TimeoutExpired:
            return subprocess.CompletedProcess(argv, 124, "", "zaman aşımı")
        except FileNotFoundError as e:
            return subprocess.CompletedProcess(argv, 127, "", str(e))


Kos = Callable[..., "subprocess.CompletedProcess[str]"]


def kombinasyon_dosyalari(kok: Path = KOK) -> list[Path]:
    return sorted((kok / "betikler" / "kombinasyonlar").glob("*.yml"))


def anahtar_oku(metin: str, anahtar: str) -> str:
    """Kombinasyon yml'inden `anahtar: değer` (tırnaksız ya da tırnaklı, ilk eşleşme)."""
    m = re.search(rf"^{re.escape(anahtar)}: *['\"]?([a-z-]*)", metin, re.M)
    return m.group(1) if m else ""


def yigin_seviye(dosya: Path) -> tuple[str, str]:
    metin = dosya.read_text(encoding="utf-8")
    return anahtar_oku(metin, "yigin"), anahtar_oku(metin, "seviye")


def copier_surumu(kok: Path = KOK) -> str:
    m = re.search(r'^_min_copier_version: *"?([0-9][0-9.]*)', (kok / "copier.yml").read_text(encoding="utf-8"), re.M)
    if not m:
        raise Hata("copier.yml'de _min_copier_version okunamadı")
    return m.group(1)


def ci_surum_oku(kok: Path = KOK) -> str:
    m = re.search(r"^ci_surum:.*?^  default: *(\S+)", (kok / "copier.yml").read_text(encoding="utf-8"), re.M | re.S)
    return m.group(1) if m else ""


def urun_komutu(yigin: str, gorev: str) -> list[str]:
    """Üründe bir görevi koşturan komut: python-cli ve godot-oyun için uv run, diğerleri için npm run."""
    if yigin in PY_YIGINLARI:
        return ["uv", "run", "python", "-m", "scripts.gorev", gorev]
    return ["npm", "run", gorev]


def urun_komut_metni(yigin: str, gorev: str) -> str:
    return shlex.join(urun_komutu(yigin, gorev))


def isaret_var_mi(dizin: Path, uzantilar: tuple[str, ...] = (".rej",)) -> bool:
    atla = {".git", "node_modules", ".venv", ".godot", "addons", "build"}
    for yol in dizin.rglob("*"):
        if atla & set(yol.relative_to(dizin).parts) or not yol.is_file():
            continue
        if yol.suffix in uzantilar:
            return True
        try:
            if ISARET_RE.search(yol.read_text(encoding="utf-8")):
                return True
        except (UnicodeDecodeError, OSError):
            continue
    return False


class Deneme:
    """Bir yığın x seviye üretiminin tüm adımları (eski uret-ve-dene.sh)."""

    def __init__(  # noqa: PLR0913
        self, yigin: str, seviye: str, *, kos: Kos, hedef: Path | None = None, veri: list[str] | None = None,
        veri_dosyasi: Path | None = None, adimlar: str = VARSAYILAN_ADIMLAR, kok: Path = KOK,
        env: dict[str, str] | None = None, yaz: Callable[[str], None] | None = None,
    ) -> None:  # fmt: skip
        if yigin not in YIGINLAR:
            raise Hata(f"bilinmeyen yığın: {yigin}")
        if seviye not in SEVIYELER:
            raise Hata(f"bilinmeyen seviye: {seviye}")
        self.yigin, self.seviye, self.kos, self.kok = yigin, seviye, kos, kok
        self.env = dict(os.environ if env is None else env)
        self.yaz = yaz or (lambda s: print(s, flush=True))
        self.adimlar = adimlar.split(",")
        self.veri = list(veri or [])
        self.zaman_asimi = float(self.env.get("ZAMAN_ASIMI", "600"))
        self.kir_dizini = Path(self.env.get("KIR_DIZINI", kok / "betikler" / "kir"))
        self.hedef_arg = hedef
        self.veri_dosyasi = self._veri_dosyasi_dogrula(veri_dosyasi)
        self.copier = shlex.split(self.env["COPIER"]) if self.env.get("COPIER") else ["uvx", f"copier@{copier_surumu(kok)}"]
        self.tmp = Path(tempfile.mkdtemp())
        self.sablon = self.tmp / "sablon"
        self.lonca = self._lonca_mi()
        self.urun = hedef or self.tmp / ("lonca/urunler/urun" if self.lonca else "urun")

    def _veri_dosyasi_dogrula(self, yol: Path | None) -> Path | None:
        if yol is None:
            return None
        if not yol.is_file():
            raise Hata(f"veri dosyası yok: {yol}")
        yol = yol.resolve()
        y, s = yigin_seviye(yol)
        for anahtar, dosyadaki, istenen in (("yigin", y, self.yigin), ("seviye", s, self.seviye)):
            if dosyadaki != istenen:
                raise Hata(f"veri dosyasında {anahtar}='{dosyadaki}', komut satırında '{istenen}'")
        self.veri += ["--data-file", str(yol)]
        return yol

    def _lonca_mi(self) -> bool:
        dosya = self.veri_dosyasi.read_text(encoding="utf-8") if self.veri_dosyasi else ""
        return "yer=lonca" in self.veri or anahtar_oku(dosya, "yer") == "lonca"

    # --- yardımcılar ---
    def adim_baslik(self, metin: str) -> None:
        self.yaz(f"\n== {metin}")

    def _kos(self, argv: list[str], *, cwd: Path | None = None, yakala: bool = False, env: dict[str, str] | None = None) -> subprocess.CompletedProcess[str]:
        return self.kos(argv, cwd=cwd, zaman_asimi=self.zaman_asimi, yakala=yakala, env=env)

    def _kos_zorunlu(self, argv: list[str], *, cwd: Path | None = None, env: dict[str, str] | None = None) -> None:
        sonuc = self._kos(argv, cwd=cwd, env=env)
        if sonuc.returncode != 0:
            raise Hata(f"komut başarısız ({sonuc.returncode}): {shlex.join(argv)}")

    def _gorev(self, *gorev: str) -> tuple[list[str], Path]:
        """Ürünün görev komutu ve koşacağı dizin (Lonca kipinde iskeletin kökü)."""
        if self.lonca:
            paket = f"urunler.{self.urun.name}.arac"
            return ["uv", "run", "python", "-m", paket, *gorev], self.urun.parents[1]
        return [*urun_komutu(self.yigin, gorev[0]), *gorev[1:]], self.urun

    def git(self, dizin: Path, *args: str, yakala: bool = False) -> subprocess.CompletedProcess[str]:
        return self.kos(["git", "-C", str(dizin), *GIT_AYAR, *args], yakala=yakala, zaman_asimi=self.zaman_asimi)

    def git_zorunlu(self, dizin: Path, *args: str) -> str:
        sonuc = self.git(dizin, *args, yakala=True)
        if sonuc.returncode != 0:
            raise Hata(f"git {' '.join(args)} başarısız: {sonuc.stdout}")
        return sonuc.stdout or ""

    def temizle(self) -> None:
        if self.env.get("SAKLA"):
            self.yaz(f"saklandı: {self.tmp}")
        else:
            shutil.rmtree(self.tmp, ignore_errors=True)

    def calisma_agaci_aktar(self, hedef: Path) -> None:
        """Çalışma ağacını (commit edilmemişler dahil, .gitignore dışındakiler) hedefe kopyalar."""
        cikti = self.kos(
            ["git", "-C", str(self.kok), "ls-files", "-z", "--cached", "--others", "--exclude-standard"], yakala=True
        ).stdout or ""
        for ad in filter(None, cikti.split("\0")):
            kaynak = self.kok / ad
            if kaynak.exists() or kaynak.is_symlink():
                (hedef / ad).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(kaynak, hedef / ad, follow_symlinks=False)

    def urun_git_baslat(self, dizin: Path, ileti: str) -> None:
        self.git_zorunlu(dizin, "init", "-q")
        self.git_zorunlu(dizin, "add", "-A")
        self.git_zorunlu(dizin, "commit", "-q", "-m", ileti)

    # --- adımlar ---
    def sablon_kopyasi(self) -> None:
        self.adim_baslik(f"şablon kopyası (çalışma ağacı) -> {self.sablon}, etiket v0.0.1")
        self.sablon.mkdir(parents=True)
        self.calisma_agaci_aktar(self.sablon)
        self.urun_git_baslat(self.sablon, "sablon: deneme kopyasi")
        self.git_zorunlu(self.sablon, "tag", "v0.0.1")

    def uret(self) -> None:
        self.adim_baslik(f"copier copy {self.yigin}/{self.seviye}")
        self._kos_zorunlu([
            *self.copier, "copy", "--vcs-ref", "v0.0.1", "--defaults", "--overwrite",
            "--data", f"yigin={self.yigin}", "--data", f"seviye={self.seviye}", *self.veri,
            str(self.sablon), str(self.urun),
        ])  # fmt: skip
        if not (self.urun / ".copier-answers.yml").is_file():
            raise Hata(".copier-answers.yml üretilmedi")
        self.urun_git_baslat(self.urun, "ilk: sablondan uretildi")

    def kur(self) -> None:
        self.adim_baslik("kurulum")
        if self.yigin == "python-cli":
            # Python ürününde yalnız jscpd için Node araçları var (yaşam döngüsü betiği yok).
            self._kos_zorunlu(["uv", "sync", "--locked", "-q"], cwd=self.urun)
        if self.yigin == "godot-oyun":
            # Node yok; GUT sabit sha256 ile addons/gut altına (git dışı).
            komut, dizin = self._gorev("gut-kur")
            if self.lonca:
                (dizin / "pyproject.toml").write_text(LONCA_PYPROJECT, encoding="utf-8")
                (dizin / "urunler/__init__.py").touch()
            else:
                self._kos_zorunlu(["uv", "sync", "--locked", "-q"], cwd=dizin)
            self._kos_zorunlu(komut, cwd=dizin)
            return
        self._kos_zorunlu(["npm", "ci", "--ignore-scripts", "--silent"], cwd=self.urun)

    def e2e(self) -> None:
        if self.yigin not in E2E_YIGINLARI:
            raise Hata(f"e2e adımı yalnız {', '.join(E2E_YIGINLARI)} için")
        self.adim_baslik("playwright e2e")
        self._kos_zorunlu(["npx", "playwright", "install", "chromium"], cwd=self.urun)
        self._kos_zorunlu(["npm", "run", "e2e"], cwd=self.urun)

    def kontrol(self) -> None:
        komut, dizin = self._gorev("kontrol")
        self.adim_baslik(" ".join(komut))
        if self.yigin == "godot-oyun":
            self.godot_kontrol(komut, dizin)
            return
        self._kos_zorunlu(komut, cwd=dizin)

    def godot_var_mi(self) -> bool:
        return any(shutil.which(a, path=self.env.get("PATH")) for a in ("godot4", "godot")) or bool(self.env.get("GODOT"))

    def godot_kontrol(self, komut: list[str], dizin: Path) -> None:
        """Godot yoksa Godot gerektiren adımlar açık mesajla atlanır; varsa test, duman, robot ve paket gerçekten koşar.

        Android paketi burada koşmaz: SDK, Java ve deneme anahtarı yalnız editör ayarı olan makinede vardır.
        """
        if not self.godot_var_mi():
            self.yaz("atlandı: godot yok (test, duman, robot, paket; PATH'te godot/godot4 ya da GODOT yok)")
            self._kos_zorunlu(komut, cwd=dizin, env={"GODOT_YOKSA_ATLA": "1"})
            return
        self._kos_zorunlu(komut, cwd=dizin, env={"GODOT_YOKSA_ATLA": "0", "ANDROID_YOKSA_ATLA": "1"})
        self.adim_baslik("godot paketleri (Linux, Windows, web; başsız) ve yayın komutu (koşmaz)")
        self._kos_zorunlu(self._gorev("paket", "linux", "windows", "web")[0], cwd=dizin)
        for dosya in ("build/linux", "build/windows", "build/web"):
            if not any((self.urun / dosya).iterdir()):
                raise Hata(f"dışa aktarım çıktısı yok: {dosya}")
        # Kombinasyonda itch_hedef öntanımlı yer tutucudur: yayinla reddetmeli, butler hiç koşmamalı.
        sonuc = self._kos(self._gorev("yayinla")[0], cwd=dizin, yakala=True)
        self.yaz(sonuc.stdout or "")
        if sonuc.returncode == 0 or "yer tutucu" not in (sonuc.stdout or ""):
            raise Hata("yayinla yer tutucu itch hedefini reddetmedi")

    def guncelle(self) -> None:
        self.adim_baslik("en yeni bağımlılıklar (npm update / uv lock --upgrade + uv sync)")
        temiz = {k: v for k, v in self.env.items() if k not in ("UV_LOCKED", "UV_FROZEN")}
        if self.yigin in PY_YIGINLARI and not self.lonca:
            self._kos_zorunlu(["uv", "lock", "--upgrade"], cwd=self.urun, env=temiz)
            self._kos_zorunlu(["uv", "sync", "-q"], cwd=self.urun, env=temiz)
        if self.yigin != "godot-oyun":
            self._kos_zorunlu(["npm", "update", "--ignore-scripts", "--silent"], cwd=self.urun)
        self.git_zorunlu(self.urun, "add", "-A")
        self.git_zorunlu(self.urun, "commit", "-q", "--allow-empty", "-m", "guncelle: en yeni bagimliliklar")

    # --- kapı kırma ---
    def geri_al(self) -> None:
        kok = self.git_zorunlu(self.urun, "rev-parse", "--show-toplevel").strip()
        if Path(kok).resolve() != self.urun.resolve():
            raise Hata("ürün git kökü değil, geri alma reddedildi")
        self.git_zorunlu(self.urun, "restore", "--worktree", "--source=HEAD", "--", ".")
        self.git_zorunlu(self.urun, "clean", "-fdq")

    def _bash_kos(self, komut: str) -> subprocess.CompletedProcess[str]:
        return self._kos(["bash", "-c", komut], cwd=self.urun, yakala=True)

    def kir_betigi(self, betik: Path) -> None:
        ad_b = betik.name
        yorumlayici = kir_yorumlayici(betik)
        liste = self.kos([*yorumlayici, str(betik), "liste", str(self.urun)], yakala=True)
        if liste.returncode != 0:
            raise Hata(f"{ad_b} liste başarısız")
        for satir in (liste.stdout or "").splitlines():
            if not satir:
                continue
            ad, _, kalan = satir.partition("|")
            komut, _, regex = kalan.partition("|")
            if not (ad and komut and regex):
                raise Hata(f"{ad_b}: satır ad|komut|regex değil (regex zorunlu): {satir}")
            self.adim_baslik(f"kapı kır: {ad} ({ad_b})")
            self._kos_zorunlu([*yorumlayici, str(betik), "uygula", ad, str(self.urun)])
            sonuc = self._bash_kos(komut)
            if sonuc.returncode == 0:
                self.yaz(sonuc.stdout or "")
                raise Hata(f"kapı '{ad}' kırılmadı (komut 0 döndü): {komut}")
            try:
                eslesme = re.search(regex, sonuc.stdout or "", re.M)
            except re.error as e:
                raise Hata(f"regex hatası: {regex} ({e})") from e
            if not eslesme:
                self.yaz(sonuc.stdout or "")
                raise Hata(f"kapı '{ad}' beklenen çıktıyı vermedi: /{regex}/")
            self.yaz(f"kırmızı (beklenen): {eslesme.group(0)}")
            self.geri_al()
            geri = self._bash_kos(komut)
            if geri.returncode != 0:
                self.yaz(geri.stdout or "")
                raise Hata(f"geri aldıktan sonra kapı '{ad}' yeşile dönmedi")
            self.yaz(f"geri alındı, yeşil: {komut}")

    def kapi_kir(self) -> None:
        betikler: list[Path] = []
        for uzanti in KIR_UZANTILARI:
            ana = self.kir_dizini / f"{self.yigin}{uzanti}"
            if ana.is_file():
                betikler.append(ana)
        for desen in (f"{self.yigin}.*", "ortak.*"):
            betikler += sorted(b for b in self.kir_dizini.glob(desen) if b.suffix in KIR_UZANTILARI and b not in betikler)
        if self.seviye != "urun" or not betikler:
            self.adim_baslik(f"kapı kırma atlandı (seviye={self.seviye}, betik sayısı: {len(betikler)})")
            return
        for b in betikler:
            self.kir_betigi(b)

    # --- update ---
    def _fark(self) -> list[str]:
        cikti = self.git_zorunlu(self.urun, "status", "--porcelain")
        return sorted(re.sub(r"^ *[A-Z?]+ +", "", s) for s in cikti.splitlines())

    def _duzeltme_etiketle(self, ek: str, etiket: str) -> None:
        duzeltme = self.sablon / "yigin" / self.yigin / "DUZELTME.md"
        with duzeltme.open("a", encoding="utf-8") as f:
            f.write(ek)
        self.git_zorunlu(self.sablon, "add", "-A")
        self.git_zorunlu(self.sablon, "commit", "-q", "-m", f"sablon: duzeltme {etiket}")
        self.git_zorunlu(self.sablon, "tag", etiket)

    def _update_sonrasi_denetle(self, etiket: str) -> None:
        if self._fark() != [".copier-answers.yml", "DUZELTME.md"]:
            self.yaz(self.git_zorunlu(self.urun, "status", "--short"))
            raise Hata("update beklenenden farklı dosyalar bıraktı (yeni profil/modül dosyası ya da ezilmiş kullanıcı değeri?)")
        answers = (self.urun / ".copier-answers.yml").read_text(encoding="utf-8")
        if not re.search(rf"^_commit: {re.escape(etiket)}", answers, re.M):
            raise Hata(f"answers _commit {etiket} olmadı")
        if isaret_var_mi(self.urun):
            raise Hata("update çakışma işareti ya da .rej bıraktı")

    def update_dene(self) -> None:
        self.adim_baslik("copier update (şablonda düzeltme -> v0.0.2)")
        if self.git_zorunlu(self.urun, "status", "--porcelain").strip():
            raise Hata("update öncesi ürün temiz değil")
        self._duzeltme_etiketle("# Düzeltme\n\nŞablondaki bir düzeltme `copier update` ile geldi.\n", "v0.0.2")
        self._kos_zorunlu([*self.copier, "update", "--defaults", "--vcs-ref", "v0.0.2"], cwd=self.urun)
        self._update_sonrasi_denetle("v0.0.2")
        self.yaz("update: yalnız DUZELTME.md ve .copier-answers.yml değişti")

    def _answers_anahtar_sil(self) -> list[str]:
        yol = self.urun / ".copier-answers.yml"
        cikti: list[str] = []
        silinen: list[str] = []
        siliyor = False
        for s in yol.read_text(encoding="utf-8").splitlines(keepends=True):
            ust = re.match(r"^([A-Za-z_]\w*):", s)
            if ust:
                siliyor = ust.group(1) in YENI_ANAHTARLAR
                if siliyor:
                    silinen.append(ust.group(1))
            if not siliyor:
                cikti.append(s)
        yol.write_text("".join(cikti), encoding="utf-8")
        return silinen

    def _kullanici_degeri_ekle(self, isaret: str) -> None:
        yol = self.urun / "site.config.json"
        if not yol.is_file():
            return
        # Kullanıcı değerleri: yer tutucular doldurulmuş, ayrıca elle eklenmiş bir anahtar.
        metin = re.sub(r"‹[^›]*›", "Kurgusal Ornek", yol.read_text(encoding="utf-8"))
        metin = re.sub(r"^\{", f'{{\n  "{isaret}": "kullanici degeri",', metin, count=1)
        if isaret not in metin:
            raise Hata("site.config.json kullanıcı değeri eklenemedi")
        yol.write_text(metin, encoding="utf-8")

    def eski_cevap_dene(self) -> None:
        self.adim_baslik("eski-cevap denemesi (yeni soru anahtarları answers'tan silinir, v0.0.3)")
        self.git_zorunlu(self.urun, "add", "-A")
        self.git_zorunlu(self.urun, "commit", "-q", "-m", "ilk update sonucu")
        silinen = self._answers_anahtar_sil()
        if not silinen:
            self.yaz("eski-cevap atlandı: answers'ta yeni soru anahtarı yok")
            return
        self.yaz(f"answers'tan silinen yeni anahtarlar: {' '.join(silinen)}")
        isaret = "_eski_cevap_denemesi"
        self._kullanici_degeri_ekle(isaret)
        self.git_zorunlu(self.urun, "add", "-A")
        self.git_zorunlu(self.urun, "commit", "-q", "-m", "kullanici: eski answers ve elle degerler")
        self._duzeltme_etiketle("\nİkinci düzeltme (eski-cevap denemesi).\n", "v0.0.3")
        self._kos_zorunlu([*self.copier, "update", "--defaults", "--vcs-ref", "v0.0.3"], cwd=self.urun)
        self._update_sonrasi_denetle("v0.0.3")
        cfg = self.urun / "site.config.json"
        if cfg.is_file():
            metin = cfg.read_text(encoding="utf-8")
            if isaret not in metin:
                raise Hata("update site.config.json kullanıcı değerini ezdi")
            if "‹" in metin:
                raise Hata("update site.config.json'a yer tutucu geri getirdi")
        self.yaz("eski-cevap update: yeni dosya yok, kullanıcı değerleri korundu")

    # --- önceki sürümden güncelleme ---
    def _onceki_atla_nedeni(self, son: str, ci: str) -> str:
        if not son:
            return "onceki atlandı: KOK'ta etiket yok"
        if son == ci:
            return f"onceki atlandı: son etiket ({son}) ci_surum'a eşit; önceki sürüm yok"
        if self.git(self.kok, "rev-parse", "-q", "--verify", f"refs/tags/{ci}", yakala=True).returncode == 0:
            return f"onceki atlandı: ci_surum etiketi ({ci}) KOK'ta zaten var"
        if self.git(self.kok, "cat-file", "-e", f"{son}:yigin/{self.yigin}", yakala=True).returncode != 0:
            return f"onceki atlandı: {son} etiketinde {self.yigin} yığını yok"
        return ""

    def onceki_dene(self) -> None:
        son = self.git_zorunlu(self.kok, "tag", "--sort=-v:refname").splitlines()[:1]
        son_etiket = son[0] if son else ""
        ci = ci_surum_oku(self.kok)
        if not ci:
            raise Hata("copier.yml'de ci_surum öntanımlısı okunamadı")
        neden = self._onceki_atla_nedeni(son_etiket, ci)
        if neden:
            self.adim_baslik(neden)
            return
        klon, onc = self.tmp / "onceki-klon", self.tmp / "onceki-urun"
        self.adim_baslik(f"önceki sürümden güncelleme: {son_etiket} -> çalışma ağacı ({ci}, yalnız geçici klonda yerel etiket)")
        self._kos_zorunlu(["git", "clone", "-q", "--no-hardlinks", "--no-checkout", str(self.kok), str(klon)])
        self.git_zorunlu(klon, "checkout", "-q", "--detach", son_etiket)
        self._kos_zorunlu([
            *self.copier, "copy", "--vcs-ref", son_etiket, "--defaults", "--overwrite",
            "--data", f"yigin={self.yigin}", "--data", f"seviye={self.seviye}", *self.veri, str(klon), str(onc),
        ])  # fmt: skip
        self.urun_git_baslat(onc, f"onceki: {son_etiket} sablonundan uretildi")
        # Klonda çalışma ağacını yeni sürüm olarak işaretle (ci_surum): geçici, yerel, yalnız klonda.
        self.git_zorunlu(klon, "rm", "-rfq", "--quiet", ".")
        self.calisma_agaci_aktar(klon)
        self.git_zorunlu(klon, "add", "-A")
        self.git_zorunlu(klon, "commit", "-q", "-m", "sablon: calisma agaci")
        self.git_zorunlu(klon, "tag", ci)
        self._kos_zorunlu([*self.copier, "update", "--defaults", "--vcs-ref", ci, "--data", f"ci_surum={ci}"], cwd=onc)
        self._onceki_denetle(onc, son_etiket, ci)

    def _onceki_denetle(self, onc: Path, son: str, ci: str) -> None:
        answers = (onc / ".copier-answers.yml").read_text(encoding="utf-8")
        if not re.search(rf"^_commit: {re.escape(ci)}$", answers, re.M):
            raise Hata(f"answers _commit {ci} olmadı")
        if isaret_var_mi(onc, (".rej", ".orig")):
            raise Hata("onceki update çakışma işareti ya da .rej/.orig bıraktı")
        for f in YENI_DOSYALAR:
            kaynak = self.kok / "yigin" / self.yigin / f
            if (kaynak.exists() or Path(f"{kaynak}.jinja").exists()) and not (onc / f).exists():
                raise Hata(f"onceki update yeni dosyayı getirmedi: {f}")
        kapilar = (
            [["python3", "-m", "scripts.gorev", "kapi"]] if self.yigin == "godot-oyun"
            else [["python3", f"scripts/{betik}"] for betik in ("check_gates.py", "mimari_denetim.py")]
        )  # fmt: skip
        for kapi in kapilar:
            if self._kos(kapi, cwd=onc).returncode != 0:
                raise Hata(f"onceki update sonrası kapı kırmızı: {shlex.join(kapi)}")
        self.yaz(f"onceki: {son} -> {ci} update temiz (çakışma yok, _commit {ci}, yeni dosyalar geldi, kapılar yeşil)")

    # --- akış ---
    def calistir(self) -> None:
        try:
            if self.urun.exists() and any(self.urun.iterdir()):
                raise Hata(f"hedef boş değil: {self.urun}")
            self.urun.mkdir(parents=True, exist_ok=True)
            self.urun = self.urun.resolve()
            self.sablon_kopyasi()
            sira: list[tuple[str, Callable[[], None]]] = [
                ("uret", self.uret), ("guncelle", self.guncelle), ("kur", self.kur), ("kontrol", self.kontrol),
                ("e2e", self.e2e), ("kir", self.kapi_kir), ("update", self.update_dene),
            ]  # fmt: skip
            for ad, islev in sira:
                if ad in self.adimlar:
                    islev()
            if "update" in self.adimlar and "eski" in self.adimlar:
                self.eski_cevap_dene()
            if "onceki" in self.adimlar:
                self.onceki_dene()
            self.adim_baslik(f"TAMAM: {self.yigin}/{self.seviye} ({self.urun})")
        finally:
            self.temizle()


# --- kök görevler ---
def ortak_test(kos: Kos, kok: Path = KOK) -> int:
    komutlar = [
        ["node", "--test", *sorted(str(p.relative_to(kok)) for p in (kok / "ortak" / "betikler").glob("*.test.mjs"))],
        ["python3", "-m", "unittest", "discover", "-s", "ortak/betikler", "-p", "test_*.py"],
        ["python3", "ortak/betikler/kapi_ek.py", "kalinti"],
        ["python3", "-m", "unittest", "discover", "-s", "betikler", "-p", "test_*.py"],
        # ortak/iz (K37): Python ve TS eş uygulama testleri (eşzamanlı defter yazımı dahil)
        ["uvx", "--from", f"pytest=={PYTEST_SURUM}", "pytest", "-q", "ortak/iz/python"],
        ["npm", "ci", "--prefix", "ortak/iz/ts", "--ignore-scripts", "--silent"],
        ["npm", "--prefix", "ortak/iz/ts", "test"],
        ["npm", "--prefix", "ortak/iz/ts", "run", "tip"],
    ]
    for komut in komutlar:
        sonuc = kos(komut, cwd=kok)
        if sonuc.returncode != 0:
            return sonuc.returncode
    return 0


def kombinasyon_secimi(kok: Path, ad: str | list[str] | None) -> list[Path]:
    dosyalar = kombinasyon_dosyalari(kok)
    if not ad:
        return dosyalar
    adlar = [ad] if isinstance(ad, str) else list(ad)
    bilinen = {d.stem for d in dosyalar}
    yok = [a for a in adlar if a not in bilinen]
    if yok:
        raise Hata(f"kombinasyon yok: {', '.join(yok)} (olanlar: {', '.join(d.stem for d in dosyalar)})")
    return [d for d in dosyalar if d.stem in adlar]


def kombinasyon_kos(kos: Kos, dosya: Path, kok: Path, ek: list[str] | None = None) -> subprocess.CompletedProcess[str]:
    yigin, seviye = yigin_seviye(dosya)
    komut = [sys.executable, str(kok / "betikler" / "gorev.py"), "dene", yigin, seviye, "--veri-dosyasi", str(dosya), *(ek or [])]
    return kos(komut, yakala=True)


def kontrol(kos: Kos, *, j: int = 3, ad: str | list[str] | None = None, kok: Path = KOK) -> int:
    dosyalar = kombinasyon_secimi(kok, ad)
    if ortak_test(kos, kok) != 0:
        return 1
    kirmizi: list[str] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, j)) as havuz:
        isler = {havuz.submit(kombinasyon_kos, kos, d, kok): d for d in dosyalar}
        for is_ in concurrent.futures.as_completed(isler):
            d, sonuc = isler[is_], is_.result()
            print(f"\n##### {d.stem}: {'yeşil' if sonuc.returncode == 0 else 'KIRMIZI'}\n{sonuc.stdout or ''}", flush=True)
            if sonuc.returncode != 0:
                kirmizi.append(d.stem)
    if kirmizi:
        print(f"KIRMIZI kombinasyonlar: {', '.join(sorted(kirmizi))}", file=sys.stderr)
        return 1
    return 0


def e2e(kos: Kos, kok: Path = KOK) -> int:
    for dosya in kombinasyon_dosyalari(kok):
        if dosya.stem not in E2E_KOMBINASYONLARI:
            continue
        yigin, _ = yigin_seviye(dosya)
        sonuc = kos([sys.executable, str(kok / "betikler" / "gorev.py"), "dene", yigin, "urun", "--veri-dosyasi", str(dosya), "--adim", "uret,kur,e2e"])
        if sonuc.returncode != 0:
            return sonuc.returncode
    return 0


def kombinasyon_matrisi(kok: Path = KOK) -> dict[str, list[dict[str, str]]]:
    satirlar: list[dict[str, str]] = []
    for d in kombinasyon_dosyalari(kok):
        yigin, seviye = yigin_seviye(d)
        if not yigin or not seviye:
            raise Hata(f"yigin/seviye eksik: {d}")
        satirlar.append({"ad": d.stem, "yigin": yigin, "seviye": seviye})
    return {"include": satirlar}


BELGE_RE = re.compile(r"^(docs/.*|[^/]+\.md|LICENSE)$")
YIGIN_DIZINI_RE = re.compile(r"^yigin/([^/]+)/")
KOMBINASYON_DOSYASI_RE = re.compile(r"^betikler/kombinasyonlar/([^/]+)\.yml$")
YIGIN_DIZINI_ESLEME = {"cekirdek": "python-cli"}  # yigin/cekirdek, python-cli'nin cekirdek seviyesidir (copier.yml)


def matris_daralt(matris: dict[str, list[dict[str, str]]], dosyalar: list[str]) -> dict[str, list[dict[str, str]]]:
    """CI dakikası: yalnız değişen dosyaların dokunduğu kombinasyonlar.

    yigin/<ad>/ o yığının kombinasyonlarını, betikler/kombinasyonlar/<ad>.yml o kombinasyonu seçer; kök
    belgeleri (docs/, *.md, LICENSE) hiçbirini seçmez. Başka her dosya (ortak/, betikler/, copier.yml,
    .github/ ...) her yığını etkileyebilir: matris olduğu gibi döner. Boş liste de olduğu gibi döner.
    """
    if not dosyalar:
        return matris
    yiginlar: set[str] = set()
    adlar: set[str] = set()
    for dosya in dosyalar:
        if m := YIGIN_DIZINI_RE.match(dosya):
            yiginlar.add(YIGIN_DIZINI_ESLEME.get(m.group(1), m.group(1)))
        elif m := KOMBINASYON_DOSYASI_RE.match(dosya):
            adlar.add(m.group(1))
        elif not BELGE_RE.match(dosya):
            return matris
    return {"include": [s for s in matris["include"] if s["yigin"] in yiginlar or s["ad"] in adlar]}


def degisen_dosyalar(taban: str, kok: Path = KOK) -> list[str]:
    """taban...HEAD farkındaki yollar; git başarısızsa boş liste (çağıran tüm matrisi koşar)."""
    r = subprocess.run(
        ["git", "-C", str(kok), "diff", "--name-only", "--no-renames", f"{taban}...HEAD"],
        capture_output=True, text=True, check=False,
    )  # fmt: skip
    return [satir for satir in r.stdout.splitlines() if satir] if r.returncode == 0 else []


def secili_matris(taban: str | None) -> dict[str, list[dict[str, str]]]:
    matris = kombinasyon_matrisi()
    return matris_daralt(matris, degisen_dosyalar(taban)) if taban else matris


def e2e_gerekli(matris: dict[str, list[dict[str, str]]]) -> bool:
    """Matriste e2e'si olan bir kombinasyon var mı (kök ci.yml e2e işinin koşulu)."""
    return any(s["ad"] in E2E_KOMBINASYONLARI for s in matris["include"])


def argumanlar() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    alt = p.add_subparsers(dest="komut", required=True)
    k = alt.add_parser("kontrol")
    k.add_argument("--j", type=int, default=3)
    k.add_argument("--kombinasyon", action="append", help="tekrarlanabilir")
    alt.add_parser("ortak-test")
    alt.add_parser("e2e")
    c = alt.add_parser("kombinasyonlar")
    c.add_argument("--json", action="store_true")
    c.add_argument("--degisen-taban", help="git ref; yalnız REF...HEAD farkının dokunduğu kombinasyonlar")
    c.add_argument("--e2e-gerekli", action="store_true", help="seçili matriste e2e kombinasyonu varsa evet, yoksa hayir yazar")
    for ad in ("uret", "dene"):
        d = alt.add_parser(ad)
        d.add_argument("yigin")
        d.add_argument("seviye")
        d.add_argument("hedef", nargs="?" if ad == "dene" else None)
        d.add_argument("--ad")
        d.add_argument("--ozellik")
        d.add_argument("--veri", action="append", default=[])
        d.add_argument("--veri-dosyasi")
        if ad == "dene":
            d.add_argument("--adim", default=VARSAYILAN_ADIMLAR)
    return p


def dene_arg(a: argparse.Namespace, kos: Kos, hedef: str | None, adim: str) -> Deneme:
    veri: list[str] = []
    for anahtar in ("ad", "ozellik"):
        if getattr(a, anahtar, None):
            veri += ["--data", f"{anahtar}={getattr(a, anahtar)}"]
    for v in a.veri:
        veri += ["--data", v]
    return Deneme(
        a.yigin, a.seviye, kos=kos, hedef=Path(hedef) if hedef else None, veri=veri,
        veri_dosyasi=Path(a.veri_dosyasi) if a.veri_dosyasi else None, adimlar=adim,
    )  # fmt: skip


def main(argv: list[str] | None = None, kos: Kos | None = None) -> int:
    a = argumanlar().parse_args(argv)
    kos = kos or Calistirici()
    try:
        if a.komut == "kontrol":
            return kontrol(kos, j=a.j, ad=a.kombinasyon)
        if a.komut == "ortak-test":
            return ortak_test(kos)
        if a.komut == "e2e":
            return e2e(kos)
        if a.komut == "kombinasyonlar":
            matris = secili_matris(a.degisen_taban)
            if a.e2e_gerekli:
                print("evet" if e2e_gerekli(matris) else "hayir")
            elif a.json:
                print(json.dumps(matris, ensure_ascii=False))
            else:
                print("\n".join(s["ad"] for s in matris["include"]))
            return 0
        dene_arg(a, kos, a.hedef, "uret" if a.komut == "uret" else a.adim).calistir()
        return 0
    except Hata as e:
        print(f"HATA: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
