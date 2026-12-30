"""Paketleme (stdlib): dort kanal, magaza AAB'si, imza, ikonlar; cikan paket acilip okunur.

Paket oyun.toml'a gore denetlenir: kapali parcanin kodu, eklentisi ve izni icinde olamaz.
"""

from __future__ import annotations

import os
import re
import shutil
import sys
import zipfile
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from . import ayar as ay
from . import godot as gd
from . import manifest as mf


@dataclass(frozen=True)
class Kanal:
    on_ayar: str  # export_presets.cfg'deki ad; dosya adi onun export_path'idir
    tur: str
    acan: str = ""  # paketi acip deneyebilen sistem (sys.platform)


KANALLAR: Mapping[str, Kanal] = {
    "android": Kanal("Android", "--export-debug"),  # deneme imzali APK, magazaya gitmez
    "windows": Kanal("Windows Desktop", "--export-release", "win32"),
    "linux": Kanal("Linux", "--export-release", "linux"),
    "web": Kanal("Web", "--export-release"),
    "aab": Kanal("Android Magaza", "--export-release"),
}
ONTANIM = ("android", "windows", "linux", "web")  # aab yalniz adiyla: yayin anahtari ister
ANDROID = ("android", "aab")
GRADLE_TIMEOUT = 1800  # ilk Gradle kosusu bagimlilik indirir
# Play: 31.08.2026'dan beri yeni uygulama ve guncelleme API 36 hedefler
# https://developer.android.com/google/play/requirements/target-sdk
EN_AZ_HEDEF_SDK = 36
IMZA = tuple(f"GODOT_ANDROID_KEYSTORE_RELEASE_{ad}" for ad in ("PATH", "USER", "PASSWORD"))
# Android'in herkesce bilinen deneme anahtari
DENEME_KULLANICI, DENEME_PAROLA = "androiddebugkey", "android"
MANIFEST = ("AndroidManifest.xml", "base/manifest/AndroidManifest.xml")  # APK, AAB
KUNYE = ("manifest", "uses-sdk")
IMZALI_RE = re.compile(r"META-INF/.+\.(RSA|EC|DSA)")
YABANCI_RE = re.compile(r"(?:^|/)(?:tests|addons/gut|scripts|arac)/")
IKONLAR = Path("build/ikon")


def yol(kanal: str) -> Path:
    """Paketin yeri: on ayarin export_path'i."""
    metin = Path(ay.ON_AYARLAR).read_text(encoding="utf-8")
    for bolum, ad, _ in ay.on_ayarlar(metin):
        if ad == KANALLAR[kanal].on_ayar:
            return Path((ay.deger(metin, bolum, "export_path") or "").strip('"'))
    raise gd.GodotHatasi(f"{ay.ON_AYARLAR}: {KANALLAR[kanal].on_ayar} on ayari yok")


def paketle(godot: str, kanal: str, deneme: bool = False) -> int:
    """build/<kanal>/ altina disa aktarir, paketi okuyup denetler; sorun varsa kirmizi."""
    cikti, bilgi = yol(kanal), KANALLAR[kanal]
    imza = imza_ortami(deneme) if kanal == "aab" else {}
    shutil.rmtree(cikti.parent, ignore_errors=True)
    cikti.parent.mkdir(parents=True)
    if kod := ikon_uret(godot):
        return kod
    tur, sure = (bilgi.tur,), gd.SURE
    if kanal in ANDROID:  # hazir APK acilis rengini almaz, Gradle ile derlenen alir
        tur, sure = ("--install-android-build-template", bilgi.tur), GRADLE_TIMEOUT
    kod, metin = gd.kos(godot, *tur, bilgi.on_ayar, str(cikti), ek_ortam=imza, sure=sure)
    if kod or not cikti.is_file():
        return _kirmizi(metin, kanal, cikti) or kod
    if hatalar := denetle(cikti, ay.oku()) if kanal in ANDROID else []:
        return _kirmizi("\n".join(hatalar), kanal, cikti)
    if sys.platform == bilgi.acan and (hata := gd.yayin_paketi_ac(cikti)):
        return _kirmizi(hata, kanal, cikti)
    boyut = sum(d.stat().st_size for d in cikti.parent.iterdir())
    ek = " deneme imzali, magazaya GITMEZ" if deneme or kanal == "android" else ""
    print(f"paket: {bilgi.on_ayar} -> {cikti} ({boyut / 1_000_000:.1f} MB){ek}")
    return 0


def _kirmizi(neden: str, kanal: str, cikti: Path) -> int:
    print(f"{neden}\nPAKET KIRMIZI: {KANALLAR[kanal].on_ayar} -> {cikti}")
    return 1


# --- Paketi okuma ---


def denetle(paket: Path, a: ay.Ayar) -> list[str]:
    """APK, AAB ya da dis aktarilan .zip: icindeki dosyalar, izinler ve siniflar oyun.toml'a uyar."""
    with zipfile.ZipFile(paket) as z:
        adlar = z.namelist()
        manifestler = [z.read(ad) for ad in adlar if ad in MANIFEST]
        dex = b"".join(z.read(ad) for ad in adlar if ad.endswith(".dex"))
    hatalar = _dosyalari_denetle(adlar, a)
    hatalar += [
        f"kapali {ad} parcasinin eklentisi pakette: {sinif}"
        for ad in a.kapali
        for sinif in ay.PARCALAR[ad].siniflar
        if f"L{sinif}/".encode() in dex
    ]
    for ogeler in map(mf.ogeler, manifestler):
        hatalar += izinleri_denetle(izinler(ogeler), a) + _kunyeyi_denetle(ogeler, a)
    if paket.suffix != ".zip" and not manifestler:
        hatalar.append("pakette AndroidManifest.xml yok")
    if paket.suffix == ".aab" and not any(IMZALI_RE.fullmatch(ad) for ad in adlar):
        hatalar.append("AAB imzasiz")
    return hatalar


def _dosyalari_denetle(adlar: list[str], a: ay.Ayar) -> list[str]:
    hatalar = [f"pakette olmamali: {ad}" for ad in adlar if YABANCI_RE.search(ad)]
    klasorler = {ad: [f"src/parcalar/{ad}/"] for ad in ay.PARCALAR}
    for klasor, ad in a.eklentiler.items():
        klasorler.setdefault(ad, []).append(f"addons/{klasor}/")
        # MIT ve benzeri lisans, metninin kopyayla gitmesini ister
        if ad == ay.HEP and not any(f"/addons/{klasor}/LICENSE" in f"/{d}" for d in adlar):
            hatalar.append(f"addons/{klasor} lisans metni pakette yok")
    for ad, yerler in klasorler.items():
        var = [d for d in adlar if any(f"/{yer}" in f"/{d}" for yer in yerler)]
        if ad in a.kapali and var:
            hatalar.append(f"kapali {ad} parcasi pakette: {var[0]}")
        if ad in a.acik and not var:
            hatalar.append(f"acik {ad} parcasi pakette yok")
    return hatalar


def izinler(ogeler: list[mf.Oge]) -> set[str]:
    return {oz["name"] for ad, oz in ogeler if ad.startswith("uses-permission")}


def izinleri_denetle(var: set[str], a: ay.Ayar) -> list[str]:
    izinli = {izin for ad in a.acik for izin in ay.PARCALAR[ad].izinler}
    hatalar = [f"izin hicbir acik parcanin degil: {izin}" for izin in sorted(var - izinli)]
    if "titresim" in a.acik and not var & set(ay.PARCALAR["titresim"].izinler):
        hatalar.append("titresim acik ama izni pakette yok")
    return hatalar


def _kunyeyi_denetle(ogeler: list[mf.Oge], a: ay.Ayar) -> list[str]:
    var: dict[str, str] = {}
    for ad, oz in ogeler:
        var |= oz if ad in KUNYE else {}
    beklenen = {"package": a.kimlik, "versionCode": str(a.surum_kodu), "versionName": a.surum}
    hatalar = [
        f"paketteki {ad}: {var.get(ad, 'yok')}, {ay.DOSYA}: {deger}"
        for ad, deger in beklenen.items()
        if var.get(ad) != deger
    ]
    hedef = var.get("targetSdkVersion", "yok")
    if not hedef.isdigit() or int(hedef) < EN_AZ_HEDEF_SDK:
        hatalar.append(f"targetSdkVersion {hedef}; Play en az {EN_AZ_HEDEF_SDK} ister")
    return hatalar


# --- Imza ve makine ---


def imza_ortami(deneme: bool) -> dict[str, str]:
    """Yayin anahtari yalniz ortamdan gelir ve yazdirilmaz; `--deneme` herkesce bilinen anahtardir."""
    if deneme:
        anahtar = editor_ayari("debug_keystore") or str(Path.home() / ".android/debug.keystore")
        if not Path(anahtar).is_file():
            raise gd.GodotHatasi("deneme anahtari yok; once `paket android` (Godot olusturur)")
        return dict(zip(IMZA, (anahtar, DENEME_KULLANICI, DENEME_PAROLA), strict=True))
    if eksik := [ad for ad in IMZA if not os.environ.get(ad)]:
        raise gd.GodotHatasi(
            f"yayin imzasi yok, ortam degiskeni bos: {', '.join(eksik)}."
            " Magazaya gitmeyen deneme icin: `paket aab --deneme`"
        )
    if not Path(os.environ[IMZA[0]]).is_file():
        raise gd.GodotHatasi(f"{IMZA[0]} bir dosya gostermiyor")
    return {ad: os.environ[ad] for ad in IMZA}


def editor_ayari(ad: str) -> str:
    """Godot editorunun Android ayari (SDK, Java, deneme anahtari); yoksa bos."""
    dosya = gd.editor_dizini() / f"editor_settings-{gd.ana_surum(gd.GODOT_SURUM)}.tres"
    metin = dosya.read_text(encoding="utf-8") if dosya.is_file() else ""
    m = re.search(rf'^export/android/{ad} = "(.*)"$', metin, re.MULTILINE)
    return m[1].replace("\\\\", "\\") if m else ""


def android_eksigi() -> str:
    """Bu makine Android paketi cikaramiyorsa nedeni."""
    if {"android_debug.apk", "android_source.zip"} & set(gd.eksik_sablonlar()):
        return "disa aktarim sablonu (`sablon-kur`)"
    for ad in ("android_sdk_path", "java_sdk_path"):
        if not (deger := editor_ayari(ad)) or not Path(deger).is_dir():
            return f"Godot editor ayari export/android/{ad}"
    return ""


def icerik_paketi(godot: str) -> int:
    """SDK'siz makinede: yalniz oyunun dosyalari .zip'e cikar ve denetlenir; izin okunmaz."""
    cikti = Path("build/icerik/oyun.zip")
    cikti.parent.mkdir(parents=True, exist_ok=True)
    cikti.unlink(missing_ok=True)
    kod, metin = gd.kos(godot, "--export-pack", KANALLAR["android"].on_ayar, str(cikti))
    if kod or not cikti.is_file():
        return _kirmizi(metin, "android", cikti) or kod
    if hatalar := denetle(cikti, ay.oku()):
        return _kirmizi("\n".join(hatalar), "android", cikti)
    print(f"icerik: {cikti} {ay.DOSYA} ile uyumlu")
    return 0


def ikon_uret(godot: str) -> int:
    """icon.svg'nin `arka` ve `on` katmanlarindan butun boylari build/ikon/ altina, acilis resmini varlik/a."""
    shutil.rmtree(IKONLAR, ignore_errors=True)
    IKONLAR.mkdir(parents=True)
    betik = Path(__file__).with_name("ikon.gd").relative_to(Path.cwd()).as_posix()
    kod, metin = gd.kos(godot, "-s", betik, "--", str(IKONLAR))
    if kod:
        print(f"{metin}\nIKON KIRMIZI")
    return kod
