"""Godot, GUT ve butler yardimcilari (stdlib). gorev.py cagirir; testler tests/py altinda.

Surumler ve ozetler burada sabittir (tek kaynak): Godot ikilisi ve disa aktarim sablonlari
resmi SHA512-SUMS.txt ile, GUT etiket arsivi sha256 ile dogrulanir.
"""

from __future__ import annotations

import hashlib
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from collections.abc import Mapping, Sequence
from pathlib import Path

GODOT_SURUM = "4.8"
GODOT_INDIR = f"https://github.com/godotengine/godot/releases/download/{GODOT_SURUM}-stable/"
ON_EK = f"Godot_v{GODOT_SURUM}-stable_"
# sys.platform -> (arsiv, icindeki ikili, sha512). Listede olmayan sistemde Godot elle kurulur.
GODOT_ARSIV = {
    "linux": (
        f"{ON_EK}linux.x86_64.zip",
        f"{ON_EK}linux.x86_64",
        "3b56f9fe8f0ea24c9af9ed820d6f7897664aef4aa0fba5fa8cfc2ed6022782bb"
        "a1a7a1ca69b940e680b0e942b3e154c651db1609c9eb9c96f31f2fad8352193b",
    ),
    "win32": (
        f"{ON_EK}win64.exe.zip",
        f"{ON_EK}win64_console.exe",
        "77434f7784af1cdec189904028a8ba1fe491c101d95eed480f9fe09d960eb33c"
        "06bd1115b03f5ad70a644315973b869296eb1cc9b8be45940b0acce4a0dd9b7a",
    ),
}
SABLON_TPZ = f"{ON_EK}export_templates.tpz"
SABLON_TPZ_SHA512 = (
    "1a9f118018565249d83751c9278940b08c1c00bf5c02951a55741a122cefed49"
    "7fe7178832ec3818b3887f7adab03b0e4f07b0526080325292d2a08679f7e307"
)
# Dort on ayarin istedigi dosyalar; arsivin kalani (macOS, iOS, 32 bit) diske yazilmaz.
SABLONLAR = (
    "android_debug.apk",
    "android_release.apk",
    "android_source.zip",
    "linux_debug.x86_64",
    "linux_release.x86_64",
    "web_nothreads_debug.zip",
    "web_nothreads_release.zip",
    "windows_debug_x86_64.exe",
    "windows_release_x86_64.exe",
    "version.txt",
)
GUT_SURUM = "9.7.1"
GUT_URL = f"https://github.com/bitwes/Gut/archive/refs/tags/v{GUT_SURUM}.zip"
GUT_SHA256 = "14969aa46adc84aa08cdd21b9f6d1a64addd92ae60b36f02d0521ed305aa4086"
ARAC = Path(".arac")
MAKINE = Path.home() / "tools" / "godot"  # makineye bir kez kurulmus Godot
BASSIZ = ("--headless", "--audio-driver", "Dummy", "--path", ".")
# Yalniz `goruntu`: gercek cizim pencere ister; pencere ekranin disinda acilir.
EKRAN_DISI = ("--position", "6000,6000", "--audio-driver", "Dummy", "--path", ".")
HATA_RE = re.compile(r"SCRIPT ERROR|^ERROR:|Parse Error", re.MULTILINE)
# 4.8 Gradle ile disa aktarirken kapanista, paket ciktiktan sonra yazar; oyunla ilgisi yoktur.
MOTOR_GURULTUSU = (
    "ERROR: EditorSettings not instantiated yet when getting setting"
    ' "export/android/shutdown_adb_on_exit".'
)
# Yalniz deneme paketi yazar: src/kabuk/kabuk_gunlugu.gd, src/his/kare_sayaci.gd
SINAMA_RE = re.compile(r"^(?:KABUK|OLCUM) ", re.MULTILINE)
# Windows'ta Godot binde birden az acilista, tek satir yazmadan bu kodla kapaniyor (gecikmeli yuklenen
# bir sistem DLL'inde islev bulunamadi; hangisi bilinmiyor). Git Bash bunu 127 gosterir.
ACILMADAN_KAPANDI = 0xC06D007F
SURE = 600  # saniye; asilmasi takilan Godot demektir
# Godot cikista `adb kill-server` cagirir; gelistiricinin telefon baglantisini kesmesin.
ORTAM = os.environ | {
    "ANDROID_ADB_SERVER_PORT": "5999",
    "ADB_SERVER_SOCKET": "tcp:127.0.0.1:5999",
}
# Oyunu acan kosular `user://`i build/oyuncu altinda gorur: oyuncunun gercek kaydina dokunulmaz.
# Windows APPDATA'ya, Linux ve macOS XDG_DATA_HOME'a bakar.
OYUNCU = Path("build/oyuncu")
YER_TUTUCU = "‹"
SURUM_RE = re.compile(r'^config/version="([^"]*)"', re.MULTILINE)
SEMVER_RE = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")


class GodotHatasi(Exception):
    """Kullaniciya yazilacak hata."""


def ana_surum(surum: str) -> str:
    """'4.8.1.stable.official' -> '4.8'."""
    return ".".join(surum.split(".")[:2])


def godot_bul() -> str | None:
    """GODOT ortam degiskeni, PATH'te godot4/godot, sonra .arac ve ~/tools/godot."""
    aday = os.environ.get("GODOT")
    if aday:
        return aday if shutil.which(aday) else None
    for ad in ("godot4", "godot"):
        yol = shutil.which(ad)
        if yol:
            return yol
    if sys.platform not in GODOT_ARSIV:
        return None
    ikili = GODOT_ARSIV[sys.platform][1]
    yereller = (dizin / ikili for dizin in (ARAC, MAKINE))
    return next((str(y.resolve()) for y in yereller if y.is_file()), None)


def godot_surumu(godot: str) -> str:
    cikti = _sureli([godot, "--version"], 60).stdout.strip()
    return cikti.splitlines()[-1] if cikti else ""


def _sureli(
    komut: list[str], sure: int, ortam: Mapping[str, str] = ORTAM
) -> subprocess.CompletedProcess[str]:
    """Suresi sinirli kosu. Godot hic calismadan kapandiysa bunu yazar ve bir kez yeniden acar."""

    def ac() -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            komut, capture_output=True, encoding="utf-8", timeout=sure, env=ortam, check=False
        )

    try:
        sonuc = ac()
        if sonuc.returncode == ACILMADAN_KAPANDI and not sonuc.stdout + sonuc.stderr:
            print(f"UYARI: Godot acilmadan kapandi ({ACILMADAN_KAPANDI:#x}), yeniden", flush=True)
            sonuc = ac()
    except subprocess.TimeoutExpired:
        raise GodotHatasi(f"{sure} sn'de bitmedi, durduruldu: {shlex.join(komut)}") from None
    return sonuc


def _ortam(args: Sequence[str]) -> dict[str, str]:
    """Ice ve disa aktarma editorun ayarini ve sablonlarini ister; gerisi deneme klasorunu gorur."""
    if args and args[0].startswith(("--import", "--export", "--install")):
        return ORTAM
    OYUNCU.mkdir(parents=True, exist_ok=True)
    veri = str(OYUNCU.resolve())
    return ORTAM | {"APPDATA": veri, "XDG_DATA_HOME": veri}


def kos(
    godot: str,
    *args: str,
    bayraklar: tuple[str, ...] = BASSIZ,
    ek_ortam: Mapping[str, str] | None = None,
    sure: int = SURE,
) -> tuple[int, str]:
    """Godot'yu kosar; betik hatasi yazan kosu cikis kodu 0 olsa da kirmizidir.

    Gelistiricinin ortamindan gelen `ek_ortam` degerleri (yayin imzasi) ciktida gizlenir.
    """
    Path("build").mkdir(exist_ok=True)
    Path("build/.gdignore").touch()  # yoksa Godot kendi ciktisini varlik sanip pakete koyar
    komut = [godot, *bayraklar, *args]
    print(f"+ {shlex.join(komut)}", flush=True)
    ek = dict(ek_ortam or {})
    sonuc = _sureli(komut, sure, _ortam(args) | ek)
    cikti = sonuc.stdout + sonuc.stderr
    for gizli in (v for ad, v in ek.items() if os.environ.get(ad) == v):
        cikti = cikti.replace(gizli, "***")
    hata = HATA_RE.search(cikti.replace(MOTOR_GURULTUSU, ""))
    return sonuc.returncode or int(bool(hata)), cikti


def yayin_paketi_ac(ikili: Path) -> str:
    """Bu makinenin yayin paketini bassiz 60 kare acar; hata bulursa metni, yoksa bos doner."""
    komut = [str(ikili.resolve()), *BASSIZ[:3], "--quit-after", "60"]
    sonuc = _sureli(komut, 60, _ortam(()))
    cikti = sonuc.stdout + sonuc.stderr
    if "Godot Engine" not in cikti:
        return f"paket acilmadi (cikis {sonuc.returncode}): {cikti}"
    if sonuc.returncode or HATA_RE.search(cikti):
        return f"paket hatali acildi (cikis {sonuc.returncode}): {cikti}"
    if SINAMA_RE.search(cikti):
        return f"yayin paketi sinama satiri yaziyor: {cikti}"
    return ""


def oyun_surumu(proje: Path = Path("project.godot")) -> str:
    """project.godot'taki surum; kaynagi oyun.toml'dur, `kapi` ikisini karsilastirir."""
    m = SURUM_RE.search(proje.read_text(encoding="utf-8"))
    if not m:
        raise GodotHatasi("project.godot'ta config/version yok")
    return m.group(1)


def _indir(url: str, hedef: Path) -> Path:
    with urllib.request.urlopen(url, timeout=600) as yanit, hedef.open("wb") as f:  # noqa: S310  # sabit https adresi
        shutil.copyfileobj(yanit, f)
    return hedef


def ozet_dogrula(dosya: Path, beklenen: str, algoritma: str) -> None:
    with dosya.open("rb") as f:
        gercek = hashlib.file_digest(f, algoritma).hexdigest()
    if gercek != beklenen:
        raise GodotHatasi(f"{dosya.name}: {algoritma} uyusmuyor: {gercek} != {beklenen}")


def _ac(dosya: Path, on_ek: str, hedef: Path, yalniz: tuple[str, ...] = ()) -> None:
    """Dogrulanmis arsivin on_ek altini hedefe yazar; `yalniz` verilirse o dosyalari."""
    with zipfile.ZipFile(dosya) as arsiv:
        for ad in arsiv.namelist():
            kisa = ad.removeprefix(on_ek)
            if not ad.startswith(on_ek) or ad.endswith("/") or (yalniz and kisa not in yalniz):
                continue
            yol = hedef / kisa
            yol.parent.mkdir(parents=True, exist_ok=True)
            with arsiv.open(ad) as kaynak, yol.open("wb") as cikti:
                shutil.copyfileobj(kaynak, cikti)


def gut_kur(hedef: Path = Path("addons/gut")) -> str:
    """GUT'u sabit etiket arsivinden addons/gut altina kurar (zaten o surumse dokunmaz)."""
    cfg = hedef / "plugin.cfg"
    if cfg.is_file() and f'version="{GUT_SURUM}"' in cfg.read_text(encoding="utf-8"):
        return f"GUT {GUT_SURUM} zaten kurulu"
    shutil.rmtree(hedef, ignore_errors=True)
    with tempfile.TemporaryDirectory() as gecici:
        arsiv = _indir(GUT_URL, Path(gecici) / "gut.zip")
        ozet_dogrula(arsiv, GUT_SHA256, "sha256")
        _ac(arsiv, f"Gut-{GUT_SURUM}/addons/gut/", hedef)
    return f"GUT {GUT_SURUM} kuruldu: {hedef}"


def godot_kur() -> str:
    """Godot yoksa ya da surumu baskaysa resmi ikiliyi .arac altina indirir."""
    kurulu = godot_bul()
    if kurulu and ana_surum(godot_surumu(kurulu)) == ana_surum(GODOT_SURUM):
        return f"Godot {GODOT_SURUM} zaten kurulu: {kurulu}"
    if sys.platform not in GODOT_ARSIV:
        raise GodotHatasi(f"{sys.platform}: Godot {GODOT_SURUM}'i elle kur, GODOT=yol ver")
    arsiv_adi, ikili, ozet = GODOT_ARSIV[sys.platform]
    with tempfile.TemporaryDirectory() as gecici:
        arsiv = _indir(GODOT_INDIR + arsiv_adi, Path(gecici) / arsiv_adi)
        ozet_dogrula(arsiv, ozet, "sha512")
        _ac(arsiv, "", ARAC)
    (ARAC / ikili).chmod(0o755)
    return f"Godot {GODOT_SURUM} kuruldu: {ARAC / ikili}"


def editor_dizini() -> Path:
    """Godot editorunun ayar dosyasinin dizini."""
    if sys.platform == "win32":
        return Path(os.environ["APPDATA"]) / "Godot"
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / "Godot"
    return Path(os.environ.get("XDG_CONFIG_HOME") or Path.home() / ".config") / "godot"


def sablon_dizini() -> Path:
    """Godot'nun disa aktarim sablonlarini aradigi kullanici dizini."""
    if sys.platform == "win32":
        kok = Path(os.environ["APPDATA"]) / "Godot"
    elif sys.platform == "darwin":
        kok = Path.home() / "Library" / "Application Support" / "Godot"
    else:
        kok = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share") / "godot"
    return kok / "export_templates" / f"{GODOT_SURUM}.stable"


def eksik_sablonlar() -> list[str]:
    return [ad for ad in SABLONLAR if not (sablon_dizini() / ad).is_file()]


def sablon_kur(elde: Path | None = None) -> str:
    """Eksik sablonlari kurar; inmis .tpz (1,3 GB) varsa yolu verilir, ozeti yine dogrulanir."""
    if not eksik_sablonlar():
        return f"sablonlar zaten kurulu: {sablon_dizini()}"
    with tempfile.TemporaryDirectory() as gecici:
        arsiv = elde or _indir(GODOT_INDIR + SABLON_TPZ, Path(gecici) / SABLON_TPZ)
        ozet_dogrula(arsiv, SABLON_TPZ_SHA512, "sha512")
        _ac(arsiv, "templates/", sablon_dizini(), SABLONLAR)
    return f"sablonlar kuruldu: {sablon_dizini()}"


def butler_komutlari(hedef: str, surum: str) -> list[list[str]]:
    """Yayin komutlari (yalniz hazirlanir; yayinla --onayla olmadan kosmaz)."""
    if YER_TUTUCU in hedef:
        raise GodotHatasi(
            f"itch hedefi yer tutucu: {hedef} (.copier-answers.yml itch_hedef, copier update)"
        )
    if not SEMVER_RE.match(surum):
        raise GodotHatasi(f"surum semver degil: {surum}")
    return [
        ["butler", "push", f"build/{kanal}", f"{hedef}:{kanal}", "--userversion", surum]
        for kanal in ("linux", "windows")
    ]
