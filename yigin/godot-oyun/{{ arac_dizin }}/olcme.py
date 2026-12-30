"""`kontrol` disindaki olcumler: ekran nasil, kare hizi kac."""

from __future__ import annotations

import re
import shutil
import struct
from pathlib import Path

from . import godot as gd

EKRANLAR = {"dikey": (390, 844), "yatay": (1280, 720)}
# Tek hamlenin yan yana kareleri: tests/robot/kareler.gd ANLAR kadar
HAMLE_KARESI = 7
HIZ_OLCUMLERI = ("acilis", "ilk hamle", "oyun")
# Kabugun ekranlari: ad -> (en, boy, 1 dp'nin pikseli)
KABUK_EKRANLARI = {"kucuk": (360, 640, 1.0), "uzun": (1080, 2400, 2.625), "yatay": (640, 360, 1.0)}


def png_boyutu(yol: Path) -> tuple[int, int]:
    en, boy = struct.unpack(">II", yol.read_bytes()[16:24])
    return en, boy


def goruntu(godot: str) -> int:
    """build/goruntu/{dikey,yatay,hamle}.png ve kabuk/; ekrani olmayan makinede kosmaz."""
    return oyun_goruntusu(godot) or hamle_goruntusu(godot) or kabuk_goruntusu(godot)


def hamle_goruntusu(godot: str) -> int:
    """build/goruntu/hamle.png: gercek dokunusla tek hamle, anlari yan yana (saniyede 60 kare)."""
    yol, (en, boy) = Path("build/goruntu/hamle.png"), EKRANLAR["dikey"]
    yol.unlink(missing_ok=True)
    pencere = ("--resolution", f"{en}x{boy}", "--fixed-fps", "60")
    betik = ("-s", "tests/robot/kareler.gd", "--", str(yol))
    kod, cikti = gd.kos(godot, *pencere, *betik, bayraklar=gd.EKRAN_DISI)
    if kod or not yol.is_file() or png_boyutu(yol) != (en * HAMLE_KARESI, boy):
        print(f"{cikti}\nGORUNTU KIRMIZI: {yol} ({HAMLE_KARESI} kare bekleniyordu)")
        return kod or 1
    print(f"goruntu: {yol} ({HAMLE_KARESI} kare)")
    return 0


def hiz(godot: str) -> int:
    """Gercek dokunusla 60 hamle oynar; acilis, ilk hamle ve oyun karelerini milisaniye yazar.

    Dikey esitleme kapali: sayi ekranin hizini degil karenin bedelini gosterir.
    """
    pencere = ("--resolution", "390x844", "--disable-vsync")
    betik = ("-s", "tests/robot/hiz.gd")
    kod, cikti = gd.kos(godot, *pencere, *betik, bayraklar=gd.EKRAN_DISI)
    satirlar = re.findall(rf"^HIZ (?:{'|'.join(HIZ_OLCUMLERI)}): .*$", cikti, re.MULTILINE)
    if kod or len(satirlar) != len(HIZ_OLCUMLERI):
        print(f"{cikti}\nHIZ KIRMIZI: olcum tamamlanmadi")
        return kod or 1
    print("\n".join(satirlar))
    return 0


def kabuk_goruntusu(godot: str) -> int:
    """build/goruntu/kabuk/<ekran>-<dil>-<ad>.png: kabugun butun ekranlari, uc boyda, iki dilde."""
    dizin = Path("build/goruntu/kabuk")
    shutil.rmtree(dizin, ignore_errors=True)
    dizin.mkdir(parents=True)
    for ad, (en, boy, yogunluk) in KABUK_EKRANLARI.items():
        secenekler = (str(dizin / ad), str(yogunluk), str(en), str(boy))
        betik = ("-s", "tests/robot/kabuk_goruntu.gd", "--", *secenekler)
        kod, cikti = gd.kos(godot, *betik, bayraklar=gd.EKRAN_DISI)
        kareler = sorted(dizin.glob(f"{ad}-*.png"))
        if kod or not kareler or any(png_boyutu(k) != (en, boy) for k in kareler):
            print(f"{cikti}\nGORUNTU KIRMIZI: {dizin / ad} ({en}x{boy} bekleniyordu)")
            return kod or 1
        print(f"goruntu: {len(kareler)} kare, {dizin / ad}-*.png ({en}x{boy})")
    return 0


def oyun_goruntusu(godot: str) -> int:
    for ad, (en, boy) in EKRANLAR.items():
        yol = Path("build/goruntu") / f"{ad}.png"
        yol.parent.mkdir(exist_ok=True)
        yol.unlink(missing_ok=True)
        betik = ("-s", "tests/robot/goruntu.gd", "--", str(yol))
        boyut = ("--resolution", f"{en}x{boy}")
        kod, cikti = gd.kos(godot, *boyut, *betik, bayraklar=gd.EKRAN_DISI)
        if kod or not yol.is_file() or png_boyutu(yol) != (en, boy):
            print(f"{cikti}\nGORUNTU KIRMIZI: {yol} ({en}x{boy} bekleniyordu)")
            return kod or 1
        print(f"goruntu: {yol} ({en}x{boy})")
    return 0
