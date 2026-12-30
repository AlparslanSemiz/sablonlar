"""`magaza` ve `yayin-hazir` gorevleri (stdlib): yayin kitini uretir, eksigini tek listede soyler.

Magazaya hicbir sey yuklenmez; yayin sahibin isidir.
"""

from __future__ import annotations

import hashlib
import json
import time
import zipfile
from collections.abc import Callable, Mapping, Sequence
from pathlib import Path

from . import ayar as ay
from . import gizlilik, magaza_video, yayin
from . import godot as gd
from . import magaza as mg
from . import magaza_metni as mm

DAMGA = mg.CIKTI / "damga.json"
KAYNAKLAR = ("src", "varlik", "addons", "tests/robot", "project.godot", "icon.svg", ay.DOSYA)
GOZARDI = (".uid", ".import")
SABLON_SIMGESI = "91a13b0c9d52fbed83c4a94dfc2f4d79a1f10ae6a35ed6f035c0290814e8b0d6"  # sablonun icon.svg'si, sha256
DENEME_IMZASI = b"Android Debug"


def metin(_: str = "") -> int:
    """Metinleri fastlane klasorune yazar; eksik ya da uzun metinde kirmizi."""
    mm.fastlane_yaz()
    hatalar = mm.eksikler()
    print("\n".join(hatalar) or f"magaza: metinler tamam, {mm.FASTLANE.as_posix()}")
    return int(bool(hatalar))


def gizlilik_yaz(_: str = "") -> int:
    ozet = gizlilik.yaz()
    print(f"magaza: {gizlilik.SAYFA.as_posix()} ve {gizlilik.CEVAPLAR.as_posix()}")
    print(f'magaza: sahip okuyup onaylarsa {mm.AYAR.as_posix()} [onay] ozet = "{ozet}"')
    return 0


# Parca: (Godot ister mi, is). `magaza` hepsini, `magaza <ad>` yalniz onu uretir.
PARCALAR: Mapping[str, tuple[bool, Callable[[str], int]]] = {
    "gizlilik": (False, gizlilik_yaz),
    "kareler": (True, mg.kareler),
    "kapak": (True, mg.kapak),
    "video": (True, magaza_video.uret),
    "metin": (False, metin),  # en sonda: eksik metin gorsellerin uretimini durdurmaz
}


def uret(adlar: Sequence[str], godotlu: Callable[[str, Callable[[str], int]], int]) -> int:
    if yabanci := set(adlar) - set(PARCALAR):
        raise gd.GodotHatasi(f"magaza parcasi yok: {sorted(yabanci)} (olanlar: {list(PARCALAR)})")
    for ad in adlar or PARCALAR:
        godot_ister, isi = PARCALAR[ad]
        basla, damga = time.monotonic(), girdi_ozeti()
        _damgala(ad, "")
        if kod := godotlu("magaza", isi) if godot_ister else isi(""):
            return kod
        _damgala(ad, damga)
        print(f"magaza {ad}: {time.monotonic() - basla:.0f} sn")
    return 0


def _damgalar() -> dict[str, str]:
    return json.loads(DAMGA.read_text(encoding="utf-8")) if DAMGA.is_file() else {}


def _damgala(ad: str, damga: str) -> None:
    DAMGA.parent.mkdir(parents=True, exist_ok=True)
    DAMGA.write_text(json.dumps(_damgalar() | {ad: damga}), encoding="utf-8")


def girdi_ozeti(kok: Path = Path()) -> str:
    """Gorsellerin bagli oldugu her sey: oyun, sahneler, anlarin yazilari, magazadaki ad."""
    ozet = hashlib.sha256()
    for kaynak in KAYNAKLAR:
        yer = kok / kaynak
        for y in sorted(yer.rglob("*")) if yer.is_dir() else [yer]:
            if y.is_file() and y.suffix not in GOZARDI and "addons/gut" not in y.as_posix():
                ozet.update(y.relative_to(kok).as_posix().encode() + b"\0" + y.read_bytes())
    genel = mm.ayar_oku(kok)
    kayitlar = [(k.dil, k.metin.get("ad"), list(k.anlar.items())) for k in mm.kayitlar(kok)]
    ek = [genel.get("one_cikan"), genel.get("video"), kayitlar]
    ozet.update(json.dumps(ek, ensure_ascii=False).encode())
    return ozet.hexdigest()


# --- yayin-hazir ---


def eksikler() -> dict[str, list[str]]:
    """Baslik: eksikleri. Bos liste o basligin tamam oldugunu soyler."""
    return {
        "metin": mm.eksikler(),
        "gizlilik ve veri guvenligi": gizlilik.eksikler(),
        "kareler": _uretilen("kareler", _kare_eksikleri),
        "one cikan gorsel ve simge": _uretilen("kapak", _kapak_eksikleri) + _simge_eksigi(),
        "video": _uretilen("video", _video_eksikleri),
        "imzali Android paketi": _paket_eksikleri(),
    }


def _uretilen(ad: str, denetim: Callable[[], list[str]]) -> list[str]:
    damga = _damgalar().get(ad)
    if not damga:
        return [f"uretilmedi (`magaza {ad}`)"]
    eski = [f"oyun ya da yazi degisti, yeniden uret (`magaza {ad}`)"]
    return denetim() + (eski if damga != girdi_ozeti() else [])


def _kare_eksikleri() -> list[str]:
    yon = ay.oku().yon
    return [h for k in mm.kayitlar() for h in mg.kare_hatalari(mg.kare_yollari(yon, k))]


def _kapak_eksikleri() -> list[str]:
    return [h for k in mm.kayitlar() for h in mg.gorsel_hatalari(k.dil)]


def _simge_eksigi() -> list[str]:
    """Sablonun kendi simgesiyle yayina cikilmaz."""
    metin = Path("icon.svg").read_text(encoding="utf-8")  # satir sonu ozeti degistirmesin
    ornek = hashlib.sha256(metin.encode()).hexdigest() == SABLON_SIMGESI
    return ["icon.svg sablonun ornek simgesi"] if ornek else []


def _video_eksikleri() -> list[str]:
    return [
        f"{yol.as_posix()} yok"
        for dil in ay.oku().diller
        for yol in (magaza_video.yol(tur, dil) for tur in magaza_video.SURE_SINIRI)
        if not yol.is_file()
    ]


def _paket_eksikleri() -> list[str]:
    paket = yayin.yol("aab")
    if not paket.is_file():
        return [f"{paket.as_posix()} yok (`paket aab`)"]
    with zipfile.ZipFile(paket) as z:
        imzalar = [z.read(ad) for ad in z.namelist() if yayin.IMZALI_RE.fullmatch(ad)]
    hatalar = yayin.denetle(paket, ay.oku())
    if any(DENEME_IMZASI in imza for imza in imzalar):
        hatalar.append(f"{paket.as_posix()} deneme imzali; magazaya gitmez")
    return hatalar


def yayin_hazir() -> int:
    """Eksiklerin tek listesi; bir eksik bile varsa kirmizi."""
    listeler = eksikler()
    for baslik, liste in listeler.items():
        print(f"[{' ' if liste else 'x'}] {baslik}")
        print("".join(f"      - {eksik}\n" for eksik in liste), end="")
    kac = sum(map(len, listeler.values()))
    print(f"YAYIN HAZIR DEGIL: {kac} eksik" if kac else "yayin kiti tamam; yuklemek sahibin isi")
    return int(bool(kac))
