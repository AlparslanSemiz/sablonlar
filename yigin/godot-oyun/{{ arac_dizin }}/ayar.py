"""oyun.toml: oyunun tek ayar dosyasi (stdlib). `ayar` turetilen degerleri yazar, `kapi` denetler.

Yalniz turetilen anahtarlar degisir; project.godot ve export_presets.cfg'nin gerisi elle ya da
editorde duzenlenir.
"""

from __future__ import annotations

import json
import re
import tomllib
from collections.abc import Iterator, Mapping
from dataclasses import dataclass, field
from pathlib import Path

from .godot import SEMVER_RE, GodotHatasi

DOSYA = "oyun.toml"
PROJE = "project.godot"
ON_AYARLAR = "export_presets.cfg"
YONLER = {"dikey": 1, "yatay": 4, "serbest": 6}  # DisplayServer.ScreenOrientation
KIMLIK_RE = re.compile(r"[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+")
DIL_RE = re.compile(r"[a-z]{2,3}(_[A-Z]{2})?")
COLOR_RE = re.compile(r"#[0-9a-fA-F]{6}")
EN_COK_KOD = 2_100_000_000  # Google Play siniri
# Pakete hicbir zaman girmeyenler; kapali parcalar buna eklenir.
DISLANAN = ("tests/*", "addons/gut/*", ".gutconfig.json", "scripts/*", "arac/*")
GUT = "gut"
HEP = "hep"  # [eklentiler]de: hicbir parcanin degil, her pakette var


@dataclass(frozen=True)
class Parca:
    """Parcanin pakette birakabilecegi iz: Android izinleri ve eklentisinin dex sinif yolu."""

    izinler: tuple[str, ...] = ()
    siniflar: tuple[str, ...] = ()


PARCALAR: Mapping[str, Parca] = {
    "titresim": Parca(izinler=("android.permission.VIBRATE",)),
    "paylasma": Parca(),
    "degerlendirme": Parca(siniflar=("com/google/android/play/core/review",)),
    "reklam": Parca(
        izinler=(
            "android.permission.INTERNET",
            "android.permission.ACCESS_NETWORK_STATE",
            "com.google.android.gms.permission.AD_ID",
        ),
        siniflar=("com/google/android/gms/ads",),
    ),
    "satin_alma": Parca(
        izinler=("com.android.vending.BILLING",), siniflar=("com/android/billingclient",)
    ),
    "gunluk": Parca(),
}


@dataclass(frozen=True)
class Ayar:
    ad: str
    kimlik: str
    surum: str
    surum_kodu: int
    yon: str
    diller: tuple[str, ...]
    acik: tuple[str, ...]
    eklentiler: Mapping[str, str] = field(default_factory=dict)
    splash_color: str = "#171c29"  # acilis goruntusunun zemini

    @property
    def kapali(self) -> tuple[str, ...]:
        return tuple(ad for ad in PARCALAR if ad not in self.acik)

    def dislanan(self) -> str:
        """On ayarlarin exclude_filter'i: testler, araclar ve kapali parcalar."""
        kod = [f"src/parcalar/{ad}/*" for ad in self.kapali]
        eklenti = [f"addons/{k}/*" for k, ad in self.eklentiler.items() if ad in self.kapali]
        return ", ".join((*DISLANAN, *kod, *eklenti))


def oku(kok: Path = Path()) -> Ayar:
    """Dosyayi okur; eksik, fazla ya da gecersiz deger GodotHatasi'dir."""
    yol = kok / DOSYA
    if not yol.is_file():
        raise GodotHatasi(f"{DOSYA} yok")
    try:
        veri = tomllib.loads(yol.read_text(encoding="utf-8"))
        oyun, parcalar = veri["oyun"], veri["parcalar"]
        ayar = Ayar(
            **{**oyun, "diller": tuple(oyun["diller"])},
            acik=tuple(ad for ad in PARCALAR if parcalar[ad]),
            eklentiler=veri.get("eklentiler", {}),
        )
    except (tomllib.TOMLDecodeError, KeyError, TypeError) as e:
        raise GodotHatasi(f"{DOSYA}: eksik, fazla ya da bozuk alan: {e}") from None
    if hatalar := _hatalar(ayar, parcalar):
        raise GodotHatasi(f"{DOSYA}: {'; '.join(hatalar)}")
    return ayar


def _hatalar(a: Ayar, parcalar: Mapping[str, object]) -> list[str]:
    kosullar = {
        "ad bos ya da tirnakli": not a.ad.strip() or '"' in a.ad or "\\" in a.ad,
        "kimlik ters alan adi degil": not KIMLIK_RE.fullmatch(a.kimlik),
        "surum semver degil": not SEMVER_RE.match(a.surum),
        f"surum_kodu 1-{EN_COK_KOD} arasi tam sayi degil": type(a.surum_kodu) is not int
        or not 1 <= a.surum_kodu <= EN_COK_KOD,
        f"yon {list(YONLER)} disinda": a.yon not in YONLER,
        "diller bos ya da dil kodu degil": not a.diller
        or not all(DIL_RE.fullmatch(d) for d in a.diller),
        "splash_color #rrggbb degil": not COLOR_RE.fullmatch(str(a.splash_color)),
        "bilinmeyen parca": set(parcalar) - set(PARCALAR),
        "parca true ya da false degil": any(type(v) is not bool for v in parcalar.values()),
        "eklentinin parcasi bilinmiyor": set(a.eklentiler.values()) - {HEP, *PARCALAR},
    }
    return [neden for neden, var in kosullar.items() if var]


# --- Godot'nun cfg bicimi: yalniz tek satirlik degerler okunur ve yazilir ---


def _dizi(degerler: tuple[str, ...]) -> str:
    return f"PackedStringArray({', '.join(json.dumps(d) for d in degerler)})"


def _metin(deger: str) -> str:
    return json.dumps(deger, ensure_ascii=False)


def _color(value: str) -> str:
    red, green, blue = (round(int(value[i : i + 2], 16) / 255, 4) for i in (1, 3, 5))
    return f"Color({red:g}, {green:g}, {blue:g}, 1)"


def _bolum(metin: str, bolum: str) -> re.Match[str] | None:
    return re.search(rf"^\[{re.escape(bolum)}\]\n(.*?)(?=^\[|\Z)", metin, re.MULTILINE | re.DOTALL)


def deger(metin: str, bolum: str, anahtar: str) -> str | None:
    """Anahtarin ham degeri; yoksa None."""
    govde = _bolum(metin, bolum)
    m = re.search(rf"^{re.escape(anahtar)}=(.*)$", govde[1], re.MULTILINE) if govde else None
    return m[1] if m else None


def degistir(metin: str, bolum: str, anahtar: str, yeni: str) -> str:
    satir = f"{anahtar}={yeni}"
    govde = _bolum(metin, bolum)
    if govde is None:
        return f"{metin.rstrip()}\n\n[{bolum}]\n\n{satir}\n"
    if deger(metin, bolum, anahtar) is None:
        icerik = f"{govde[1].rstrip()}\n{satir}\n\n" if govde[1].strip() else f"\n{satir}\n\n"
    else:
        desen = re.compile(rf"^{re.escape(anahtar)}=.*$", re.MULTILINE)
        icerik = desen.sub(lambda _: satir, govde[1], count=1)
    return metin[: govde.start(1)] + icerik + metin[govde.end(1) :]


def on_ayarlar(metin: str) -> Iterator[tuple[str, str, str]]:
    """(bolum, ad, platform): export_presets.cfg'deki her on ayar."""
    for m in re.finditer(r"^\[(preset\.\d+)\]$", metin, re.MULTILINE):
        ad, platform = (deger(metin, m[1], a) or '""' for a in ("name", "platform"))
        yield m[1], json.loads(ad), json.loads(platform)


# --- Turetme ---


def _proje_degerleri(kok: Path, a: Ayar) -> dict[tuple[str, str], str]:
    acik = [k for k, ad in a.eklentiler.items() if ad in a.acik]
    eklentiler = [GUT, *(k for k in acik if (kok / "addons" / k / "plugin.cfg").is_file())]
    return {
        ("application", "config/name"): _metin(a.ad),
        ("application", "config/version"): _metin(a.surum),
        ("application", "boot_splash/bg_color"): _color(a.splash_color),
        ("display", "window/handheld/orientation"): str(YONLER[a.yon]),
        ("editor_plugins", "enabled"): _dizi(
            tuple(f"res://addons/{k}/plugin.cfg" for k in eklentiler)
        ),
        ("oyun", "diller"): _dizi(a.diller),
        ("oyun", "parcalar"): _dizi(a.acik),
    }


def _on_ayar_degerleri(metin: str, a: Ayar) -> dict[tuple[str, str], str]:
    platforma = {
        "Android": {
            "version/code": str(a.surum_kodu),
            "package/unique_name": _metin(a.kimlik),
            "package/name": _metin(a.ad),
            "splash_screen/background_color": _color(a.splash_color),
            "permissions/vibrate": "true" if "titresim" in a.acik else "false",
        },
        "iOS": {
            "application/bundle_identifier": _metin(a.kimlik.replace("_", "-")),
            "application/version": _metin(str(a.surum_kodu)),
        },
    }
    sonuc = {}
    for bolum, _, platform in on_ayarlar(metin):
        sonuc[bolum, "exclude_filter"] = _metin(a.dislanan())
        for anahtar, yeni in platforma.get(platform, {}).items():
            sonuc[f"{bolum}.options", anahtar] = yeni
    return sonuc


def farklar(kok: Path, a: Ayar) -> dict[str, dict[tuple[str, str], str]]:
    """{dosya: {(bolum, anahtar): olmasi gereken}}; yalniz oyun.toml'dan ayrilanlar."""
    proje, on_ayar = ((kok / ad).read_text(encoding="utf-8") for ad in (PROJE, ON_AYARLAR))
    istenen = {
        PROJE: (proje, _proje_degerleri(kok, a)),
        ON_AYARLAR: (on_ayar, _on_ayar_degerleri(on_ayar, a)),
    }
    return {
        ad: {yer: v for yer, v in degerler.items() if deger(metin, *yer) != v}
        for ad, (metin, degerler) in istenen.items()
    }


def uygula(kok: Path = Path()) -> list[str]:
    """Ayrilan degerleri yazar, yazilanlari doner."""
    yazilan = []
    for ad, degerler in farklar(kok, oku(kok)).items():
        if not degerler:
            continue
        metin = (kok / ad).read_text(encoding="utf-8")
        for (bolum, anahtar), yeni in degerler.items():
            metin = degistir(metin, bolum, anahtar, yeni)
            yazilan.append(f"{ad} [{bolum}] {anahtar}={yeni}")
        (kok / ad).write_text(metin, encoding="utf-8", newline="\n")
    return yazilan


def denetle(kok: Path) -> list[str]:
    """`kapi` icin: turetilen degerler guncel, acik parcanin uygulamasi, eklentinin sahibi var."""
    try:
        a = oku(kok)
    except GodotHatasi as e:
        return [str(e)]
    hatalar = [
        f"{ad}: [{bolum}] {anahtar} {DOSYA} ile uyusmuyor (`ayar` kos)"
        for ad, degerler in farklar(kok, a).items()
        for bolum, anahtar in degerler
    ]
    hatalar += [
        f"{DOSYA}: {ad} acik ama src/parcalar/{ad}/{ad}.gd yok"
        for ad in a.acik
        if not (kok / f"src/parcalar/{ad}/{ad}.gd").is_file()
    ]
    klasorler = {y.name for y in (kok / "addons").glob("*") if y.is_dir()} - {GUT}
    return hatalar + [
        f"{DOSYA}: addons/{ad} hangi parcanin (ya da {HEP}), [eklentiler]de yazmiyor"
        for ad in sorted(klasorler - set(a.eklentiler))
    ]


def surum_artir(yeni: str, kok: Path = Path()) -> Ayar:
    """Surumu yazar ve surum kodunu bir artirir; `yeni` eskisiyle ayniysa yalniz kod artar."""
    eski = oku(kok)
    if not SEMVER_RE.match(yeni) or _sayilar(yeni) < _sayilar(eski.surum):
        raise GodotHatasi(f"surum {yeni}: {eski.surum} ya da daha yeni bir semver olmali")
    metin = (kok / DOSYA).read_text(encoding="utf-8")
    for anahtar, eskisi, yenisi in (
        ("surum", f'"{eski.surum}"', f'"{yeni}"'),
        ("surum_kodu", str(eski.surum_kodu), str(eski.surum_kodu + 1)),
    ):
        desen = rf"^({anahtar}\s*=\s*){re.escape(eskisi)}"
        metin, kac = re.subn(desen, lambda m, y=yenisi: m[1] + y, metin, flags=re.MULTILINE)
        if kac != 1:
            raise GodotHatasi(f"{DOSYA}: {anahtar} satiri bulunamadi")
    (kok / DOSYA).write_text(metin, encoding="utf-8", newline="\n")
    uygula(kok)
    return oku(kok)


def _sayilar(surum: str) -> tuple[int, ...]:
    return tuple(int(s) for s in surum.split("."))
