"""Robot oyuncu: butun stratejiler ayni tohumlarla iki ayri surecte oynar (tests/robot/robot.gd).

Kirmizi: coken surec, takilan tur, iki kosunun izinin farkli olmasi ya da birbirinin ayni turlar.
Surec acmak pahali, tur ucuz: tur sayisi artinca surec sayisi artmaz.
Denge olcutu oyuna ozgudur; oyun kendi esigini `sorunlar` icine ekler.
"""

from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor

from . import godot as gd

ONTANIM_TUR = 500

Olcum = dict[str, int | str]


def olcumler(cikti: str) -> list[Olcum]:
    on_ek = "ROBOT "
    return [json.loads(s.removeprefix(on_ek)) for s in cikti.splitlines() if s.startswith(on_ek)]


def _kos(godot: str, tur: int) -> list[Olcum]:
    kod, cikti = gd.kos(godot, "-s", "tests/robot/robot.gd", "--", str(tur))
    bulunan = olcumler(cikti)
    if kod or not bulunan:
        raise gd.GodotHatasi(f"robot coktu (cikis {kod})\n{cikti[-3000:]}")
    return bulunan


def sorunlar(ilk: Olcum, ikinci: Olcum) -> list[str]:
    ad, bulunan = ilk["ad"], []
    if ilk != ikinci:
        bulunan.append(f"{ad}: ayni tohumlar iki kosuda farkli oynadi (belirlenimci degil)")
    if ilk["takilan"]:
        bulunan.append(f"{ad}: {ilk['takilan']} tur takildi")
    if ilk["farkli"] != ilk["tur"]:
        bulunan.append(f"{ad}: {ilk['tur']} turun yalniz {ilk['farkli']} tanesi farkli")
    return bulunan


def rapor(godot: str, tur: int = ONTANIM_TUR) -> int:
    if tur < 1:
        raise gd.GodotHatasi(f"robot: tur {tur}; en az 1 olmali")
    basla = time.monotonic()
    with ThreadPoolExecutor() as havuz:
        ilk, ikinci = havuz.map(lambda _: _kos(godot, tur), range(2))
    sure = time.monotonic() - basla
    hatalar = []
    print("| strateji | tur | ortalama puan | takilan | iz |\n|---|---|---|---|---|")
    for a, b in zip(ilk, ikinci, strict=True):
        ortalama = float(a["puan"]) / tur
        print(f"| {a['ad']} | {tur} | {ortalama:.1f} | {a['takilan']} | {str(a['iz'])[:12]} |")
        hatalar += sorunlar(a, b)
    print(f"robot: {2 * tur * len(ilk)} tur, 2 surec, {sure:.1f} sn")
    for hata in hatalar:
        print(f"ROBOT KIRMIZI: {hata}")
    return 1 if hatalar else 0
