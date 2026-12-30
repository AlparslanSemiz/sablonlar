"""Magaza gorselleri (stdlib): kareler, one cikan gorsel ve simge. Komutlari hazirlik.py'dedir.

Hepsi build/magaza/ altina yazilir, hicbir sey YUKLENMEZ. Kareler oyunun gercek ekranidir; hangi
anlar oldugunu oyun soyler (tests/robot/magaza_anlari.gd), yazilari magaza/<dil>.toml tasir.

Olculer 27.12.2026'da resmi sayfalardan okundu:
- Google Play https://support.google.com/googleplay/android-developer/answer/9866151
  telefon ve tablet 9:16 ya da 16:9, oneri icin en az 1080 px, tablette 1080-7680 px, uzun kenar kisanin
  en cok 2,3 kati, alfa yok, telefon karesi 8 MB; one cikan 1024x500 alfasiz; simge 512x512, 1024 KB
- App Store https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/
  zorunlu: Dynamic Island orta (1206x2622) ve iPad 13 inc (2064x2752); iPhone Duo Nisan 2027'den beri
  iOS 27.1 SDK ile; alfa yok
"""

from __future__ import annotations

import hashlib
import json
import shutil
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

from . import ayar as ay
from . import godot as gd
from . import magaza_metni as mm
from . import yayin
from .olcme import png_boyutu

CIKTI = Path("build/magaza")
BETIK = "tests/robot/magaza.gd"
RGB = 2  # PNG renk turu; 6 alfalidir
KAPAK = (1024, 500)
SIMGE = (512, 512)
KARE = ("--fixed-fps", "60", "--disable-vsync")
EN_BUYUK_SIMGE, EN_BUYUK_KARE = 1024 * 1024, 8 * 1000 * 1000


@dataclass(frozen=True)
class Boy:
    magaza: str  # play | apple
    klasor: str  # Play'de fastlane klasoru, App Store'da dosya on eki
    en: int
    boy: int
    yogunluk: float  # cihazda 1 dp'nin pikseli


BOYLAR: Mapping[str, Boy] = {
    "telefon": Boy("play", "phoneScreenshots", 1080, 1920, 2.625),
    "tablet7": Boy("play", "sevenInchScreenshots", 1080, 1920, 1.8),
    "tablet10": Boy("play", "tenInchScreenshots", 1440, 2560, 1.8),
    "iphone": Boy("apple", "iphone", 1206, 2622, 3.0),
    "iphone-buyuk": Boy("apple", "iphone-buyuk", 1320, 2868, 3.0),
    "iphone-duo-dis": Boy("apple", "iphone-duo-dis", 1398, 2034, 3.0),
    "iphone-duo-ic": Boy("apple", "iphone-duo-ic", 2007, 2853, 3.0),
    "ipad": Boy("apple", "ipad", 2064, 2752, 2.0),
}


def boylar(yon: str) -> dict[str, Boy]:
    """Yatay oyunda ayni boylar yan yatar; `serbest` telefonda dikey tutulur."""
    if yon != "yatay":
        return dict(BOYLAR)
    return {ad: Boy(b.magaza, b.klasor, b.boy, b.en, b.yogunluk) for ad, b in BOYLAR.items()}


def on_ek(boy: Boy, dil: str) -> str:
    """Karenin yolu, sira numarasindan oncesi."""
    play, apple = mm.MAGAZA_DILI[dil]
    if boy.magaza == "play":
        return f"{mm.FASTLANE.as_posix()}/metadata/android/{play}/images/{boy.klasor}/"
    return f"{mm.FASTLANE.as_posix()}/screenshots/{apple}/{boy.klasor}-"


def kare_yollari(yon: str, k: mm.Kayit) -> dict[Path, tuple[int, int]]:
    """Bir dilin butun kareleri ve olmasi gereken boylari."""
    return {
        Path(f"{on_ek(b, k.dil)}{sira}-{an}.png"): (b.en, b.boy)
        for b in boylar(yon).values()
        for sira, an in enumerate(k.anlar, 1)
    }


def kapak_yolu(dil: str, ad: str = "featureGraphic.png") -> Path:
    return mm.FASTLANE / "metadata/android" / mm.MAGAZA_DILI[dil][0] / "images" / ad


# --- Godot kosulari ---


def plan(k: mm.Kayit, **ek: object) -> dict[str, object]:
    anlar = [{"ad": ad, "baslik": yazi} for ad, yazi in k.anlar.items()]
    return {"dil": k.dil, "anlar": anlar, **ek}


def kos(godot: str, kip: str, istek: dict[str, object], *once: str) -> str:
    """Bos doner; kirmiziysa Godot'nun ciktisi."""
    yol = CIKTI / f"plan-{kip}.json"
    yol.parent.mkdir(parents=True, exist_ok=True)
    yol.write_text(json.dumps(istek, ensure_ascii=False), encoding="utf-8")
    betik = ("-s", BETIK, "--", kip, yol.as_posix())
    kod, cikti = gd.kos(godot, *once, *betik, bayraklar=gd.EKRAN_DISI)
    return (cikti or "?") if kod else ""


def kareler(godot: str) -> int:
    """Her dilde, her magaza boyunda, her an icin bir kare."""
    yon = ay.oku().yon
    for k in mm.kayitlar():
        beklenen = kare_yollari(yon, k)
        for klasor in {y.parent for y in beklenen}:
            shutil.rmtree(klasor, ignore_errors=True)
            klasor.mkdir(parents=True)
        boy_plani = [
            {"en": b.en, "boy": b.boy, "yogunluk": b.yogunluk, "on_ek": on_ek(b, k.dil)}
            for b in boylar(yon).values()
        ]
        hata = kos(godot, "kareler", plan(k, boylar=boy_plani), *KARE)
        if hata or (hatalar := kare_hatalari(beklenen)):
            return kirmizi(hata or "\n".join(hatalar))
        print(f"magaza: {k.dil}: {len(beklenen)} kare")
    return 0


def kapak(godot: str) -> int:
    """1024x500 one cikan gorsel (adla) ve 512 simge; ikisi de her dilin klasorunde."""
    if kod := yayin.ikon_uret(godot):
        return kod
    for k in mm.kayitlar():
        yol = kapak_yolu(k.dil)
        yol.parent.mkdir(parents=True, exist_ok=True)
        ad = k.metin.get("ad", "")
        ad = ay.oku().ad if not ad or mm.YER_TUTUCU.search(ad) else ad.partition(":")[0]
        istek = plan(k, ad=ad, kapak_yolu=yol.as_posix(), one_cikan=mm.ayar_oku().get("one_cikan"))
        if hata := kos(godot, "kapak", istek, *KARE):
            return kirmizi(hata)
        shutil.copyfile(yayin.IKONLAR / "play.png", kapak_yolu(k.dil, "icon.png"))
        if hatalar := gorsel_hatalari(k.dil):
            return kirmizi("\n".join(hatalar))
        print(f"magaza: {k.dil}: one cikan gorsel ve simge")
    return 0


def kirmizi(neden: str) -> int:
    print(f"{neden}\nMAGAZA KIRMIZI")
    return 1


# --- Denetim ---


def kare_hatalari(beklenen: Mapping[Path, tuple[int, int]]) -> list[str]:
    hatalar = [
        neden
        for yol, boyut in beklenen.items()
        for neden in png_hatalari(yol, boyut, EN_BUYUK_KARE)
    ]
    ayni = _aynilar(beklenen)
    return hatalar + [f"{y.as_posix()}: bir oncekiyle ayni resim" for y in ayni]


def _aynilar(beklenen: Mapping[Path, tuple[int, int]]) -> list[Path]:
    """Ayni klasorde birbirinin ayni iki kare, oyunun ani acamadigini gosterir."""
    gorulen: set[tuple[Path, str]] = set()
    sonuc = []
    for yol in filter(Path.is_file, beklenen):
        ozet = (yol.parent, hashlib.sha256(yol.read_bytes()).hexdigest())
        sonuc += [yol] if ozet in gorulen else []
        gorulen.add(ozet)
    return sonuc


def gorsel_hatalari(dil: str) -> list[str]:
    simge = kapak_yolu(dil, "icon.png")
    return [
        *png_hatalari(kapak_yolu(dil), KAPAK, EN_BUYUK_KARE),
        *png_hatalari(simge, SIMGE, EN_BUYUK_SIMGE, renk=None),
    ]


def png_hatalari(
    yol: Path, boyut: tuple[int, int], en_buyuk: int, renk: int | None = RGB
) -> list[str]:
    if not yol.is_file():
        return [f"{yol.as_posix()} yok"]
    veri = yol.read_bytes()
    kosullar = {
        f"{png_boyutu(yol)}, {boyut} olmali": png_boyutu(yol) != boyut,
        f"{len(veri)} bayt, sinir {en_buyuk}": len(veri) > en_buyuk,
        "saydamlik kanali var": renk is not None and veri[25] != renk,
    }
    return [f"{yol.as_posix()}: {neden}" for neden, var in kosullar.items() if var]
