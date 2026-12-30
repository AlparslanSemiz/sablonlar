"""magaza/<dil>.toml ve magaza/magaza.toml: magaza metinleri, sinirlari, fastlane klasoru (stdlib).

Sinirlar, 27.12.2026'da resmi sayfalardan okundu:
- Google Play: ad 30, kisa 80, uzun 4000 https://support.google.com/googleplay/android-developer/answer/9859152
  yenilik 500 https://support.google.com/googleplay/android-developer/answer/9859348
- App Store: ad 30, alt baslik 30
  https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/
  tanitim 170, aciklama 4000, anahtar 100 BAYT, her biri 2 harften uzun
  https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/
- Goruntu yazisinda siralama, fiyat ve "simdi indir" sozu yok
  https://support.google.com/googleplay/android-developer/answer/9866151
"""

from __future__ import annotations

import re
import tomllib
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from . import ayar as ay
from .godot import GodotHatasi

DIZIN = Path("magaza")
AYAR = DIZIN / "magaza.toml"
FASTLANE = Path("build/magaza/fastlane")
SINIRLAR: Mapping[str, int] = {
    "ad": 30,
    "alt_baslik": 30,
    "kisa": 80,
    "tanitim": 170,
    "uzun": 4000,
    "yenilik": 500,
}
ANAHTAR_BAYT, ANAHTAR_EN_AZ = 100, 3
EN_COK_AN, EN_AZ_AN = 8, 3  # Play telefon basina 8 kabul eder, oyunda onerilmek icin 3 ister
# oyunun dil kodu: (Google Play, App Store)
MAGAZA_DILI: Mapping[str, tuple[str, str]] = {
    "en": ("en-US", "en-US"),
    "tr": ("tr-TR", "tr"),
    "de": ("de-DE", "de-DE"),
    "es": ("es-ES", "es-ES"),
    "fr": ("fr-FR", "fr-FR"),
    "it": ("it-IT", "it"),
    "nl": ("nl-NL", "nl-NL"),
    "pl": ("pl-PL", "pl"),
    "ru": ("ru-RU", "ru"),
    "ja": ("ja-JP", "ja"),
    "ko": ("ko-KR", "ko"),
    "pt_BR": ("pt-BR", "pt-BR"),
    "zh_CN": ("zh-CN", "zh-Hans"),
}
YER_TUTUCU = re.compile(
    r"YAZ:|[‹›]|\bTODO\b|\bFIXME\b|\b(?i:lorem ipsum)\b|\bx{3,}\b|\[[^\W\d_a-z][^\]a-zçğıöşü]{2,}\]|<[A-Z_ ]{3,}>"
)
YASAK_SOZ = re.compile(
    r"#\s?1\b|\b(?:best|top|new|discount|sale|million downloads|(?:download|install|play|try) now"
    r"|en iyi|bir numara|indirimli?|(?:hemen|şimdi) (?:indir|yükle|oyna|dene))\b",
    re.IGNORECASE,
)
# fastlane dosya adi: alan. supply ve deliver bu klasoru oldugu gibi okur.
PLAY = {"title": "ad", "short_description": "kisa", "full_description": "uzun"}
APPLE = {
    "name": "ad",
    "subtitle": "alt_baslik",
    "promotional_text": "tanitim",
    "description": "uzun",
    "keywords": "anahtar",
    "release_notes": "yenilik",
}


@dataclass(frozen=True)
class Kayit:
    """Bir dilin magaza kaydi; anlarin sirasi magazadaki siradir."""

    dil: str
    metin: Mapping[str, str]
    anlar: Mapping[str, str]


def _toml(yol: Path) -> dict[str, object]:
    try:
        return tomllib.loads(yol.read_text(encoding="utf-8"))
    except FileNotFoundError:
        raise GodotHatasi(f"{yol.as_posix()} yok") from None
    except tomllib.TOMLDecodeError as e:
        raise GodotHatasi(f"{yol.as_posix()}: {e}") from None


def oku(dil: str, kok: Path = Path()) -> Kayit:
    veri = _toml(kok / DIZIN / f"{dil}.toml")
    parcalar = [veri.get(bolum) for bolum in ("metin", "anlar")]
    if any(
        not isinstance(p, dict) or any(not isinstance(v, str) for v in p.values()) for p in parcalar
    ):
        raise GodotHatasi(f"magaza/{dil}.toml: [metin] ve [anlar] yalniz metin tasir")
    metin, anlar = parcalar
    return Kayit(dil, {ad: v.strip() for ad, v in metin.items()}, anlar)  # type: ignore[union-attr]


def ayar_oku(kok: Path = Path()) -> dict[str, object]:
    return _toml(kok / AYAR)


def kayitlar(kok: Path = Path()) -> list[Kayit]:
    diller = ay.oku(kok).diller
    if yabanci := set(diller) - set(MAGAZA_DILI):
        raise GodotHatasi(f"magaza dil kodu bilinmiyor: {sorted(yabanci)} (magaza_metni.py)")
    return [oku(dil, kok) for dil in diller]


def sinir_hatalari(kok: Path = Path()) -> list[str]:
    """`kapi` icin: yazilmis metin sinirini asamaz. Eksik metin burada degil, `eksikler`dedir."""
    if not (kok / DIZIN).is_dir():
        return []
    try:
        hepsi = kayitlar(kok)
    except GodotHatasi as e:
        return [str(e)]
    hatalar = [h for k in hepsi for h in _uzunluk_hatalari(k)]
    return hatalar + [
        f"magaza/{k.dil}.toml: [anlar] adlari ya da sirasi {hepsi[0].dil} ile ayni degil"
        for k in hepsi[1:]
        if list(k.anlar) != list(hepsi[0].anlar)
    ]


def _uzunluk_hatalari(k: Kayit) -> list[str]:
    hatalar = [
        f"magaza/{k.dil}.toml: {ad} {len(k.metin[ad])} karakter, sinir {sinir}"
        for ad, sinir in SINIRLAR.items()
        if len(k.metin.get(ad, "")) > sinir
    ]
    if (bayt := len(k.metin.get("anahtar", "").encode())) > ANAHTAR_BAYT:
        hatalar.append(f"magaza/{k.dil}.toml: anahtar {bayt} bayt, sinir {ANAHTAR_BAYT}")
    if fazla := set(k.metin) - {*SINIRLAR, "anahtar"}:
        hatalar.append(f"magaza/{k.dil}.toml: bilinmeyen alan: {sorted(fazla)}")
    return hatalar


def eksikler(kok: Path = Path()) -> list[str]:
    """Yayindan once kapanmasi gereken metin eksikleri; sinir asimi da icindedir."""
    hatalar = sinir_hatalari(kok) if (kok / DIZIN).is_dir() else [f"{DIZIN}/ klasoru yok"]
    if hatalar:
        return hatalar
    for k in kayitlar(kok):
        yer = f"magaza/{k.dil}.toml"
        for ad in (*SINIRLAR, "anahtar"):
            hatalar += [f"{yer}: {ad} {neden}" for neden in _bos_ya_da_tutucu(k.metin.get(ad, ""))]
        for ad, yazi in k.anlar.items():
            hatalar += [f"{yer}: [anlar] {ad} {neden}" for neden in _bos_ya_da_tutucu(yazi)]
            if soz := YASAK_SOZ.search(yazi):
                hatalar.append(f"{yer}: [anlar] {ad}: Google Play bu sozu istemez: {soz[0]}")
        if not EN_AZ_AN <= len(k.anlar) <= EN_COK_AN:
            hatalar.append(f"{yer}: {len(k.anlar)} an var; {EN_AZ_AN}-{EN_COK_AN} olmali")
        hatalar += [f"{yer}: anahtar {neden}" for neden in _anahtar_hatalari(k.metin)]
    return hatalar


def _bos_ya_da_tutucu(metin: str) -> list[str]:
    if not metin.strip():
        return ["bos"]
    tutucu = YER_TUTUCU.search(metin)
    return [f"yer tutucu kalmis: {tutucu[0]}"] if tutucu else []


def _anahtar_hatalari(metin: Mapping[str, str]) -> list[str]:
    ham = metin.get("anahtar", "").split(",")
    kelimeler = [k.strip().casefold() for k in ham]
    kosullar = {
        f"her biri en az {ANAHTAR_EN_AZ} harf olmali": any(
            len(k) < ANAHTAR_EN_AZ for k in kelimeler
        ),
        "yinelenen kelime var": len(set(kelimeler)) != len(kelimeler),
        "virgulden sonra bosluk bayt harcar": any(k != k.strip() for k in ham),
        "oyunun adini tekrar ediyor": metin.get("ad", "").casefold() in kelimeler,
    }
    return [neden for neden, var in kosullar.items() if var]


def fastlane_yaz(kok: Path = Path()) -> list[Path]:
    """Metinleri fastlane'in klasor duzenine yazar: elle yapistirmak ya da ileride yuklemek icin."""
    a, cikti = ay.oku(kok), kok / FASTLANE
    genel = ayar_oku(kok)
    adresler = {"privacy_url": "gizlilik_adresi", "support_url": "destek_adresi"}
    dosyalar: dict[Path, str] = {}
    for k in kayitlar(kok):
        play, apple = MAGAZA_DILI[k.dil]
        android = cikti / "metadata/android" / play
        dosyalar |= {android / f"{d}.txt": k.metin.get(alan, "") for d, alan in PLAY.items()}
        dosyalar[android / f"changelogs/{a.surum_kodu}.txt"] = k.metin.get("yenilik", "")
        ios = cikti / "metadata" / apple
        dosyalar |= {ios / f"{d}.txt": k.metin.get(alan, "") for d, alan in APPLE.items()}
        dosyalar |= {ios / f"{d}.txt": str(genel.get(alan, "")) for d, alan in adresler.items()}
    for yol, metin in dosyalar.items():
        yol.parent.mkdir(parents=True, exist_ok=True)
        yol.write_text(metin, encoding="utf-8", newline="\n")
    return list(dosyalar)
