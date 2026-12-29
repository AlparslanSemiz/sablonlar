"""Robot oyuncu: butun stratejiler ayni tohumlarla iki ayri surecte oynar (tests/robot/robot.gd).

Kirmizi: coken surec, takilan tur, iki kosunun izinin farkli olmasi ya da birbirinin ayni turlar.
Surec acmak pahali, tur ucuz: tur sayisi artinca surec sayisi artmaz.
Denge siniri oyunundur: tests/robot/strateji.gd EN_AZ_PUAN ve EN_COK_PUAN; disina cikan kirmizi.
Iki kisilik oyunda (kural `kazanan()` verir) kazanma paylari da yazilir; istege bagli EN_COK_FARK
(yuzde puani) baslayan ile oteki arasindaki farki sinirlar.
Altin iz: strateji basina ilk 10 tohumun adimlari saklanan dosyadakiyle ayni degilse kirmizi.
"""

from __future__ import annotations

import json
import lzma
import time
from concurrent.futures import ThreadPoolExecutor
from itertools import zip_longest
from pathlib import Path
from typing import Any

from . import godot as gd

ONTANIM_TUR = 500
EN_AZ_TUR = 10  # robot.gd IZ_TOHUMU: altin iz bu kadar turu ister
ALTIN_IZ = Path("tests/robot/altin_iz.txt.xz")
IZ_NEDENLERI = Path("tests/robot/altin_iz_nedenleri.txt")

Olcum = dict[str, Any]


def olcumler(cikti: str) -> list[Olcum]:
    on_ek = "ROBOT "
    return [json.loads(s.removeprefix(on_ek)) for s in cikti.splitlines() if s.startswith(on_ek)]


def _kos(godot: str, tur: int) -> tuple[list[Olcum], str]:
    kod, cikti = gd.kos(godot, "-s", "tests/robot/robot.gd", "--", str(tur))
    bulunan = olcumler(cikti)
    if kod or not bulunan:
        raise gd.GodotHatasi(f"robot coktu (cikis {kod})\n{cikti[-3000:]}")
    satirlar = [s for s in cikti.splitlines() if s.startswith(("TUR ", "IZ "))]
    return bulunan, "".join(f"{s}\n" for s in satirlar)


def iz_farki(beklenen: str, bulunan: str) -> str | None:
    """Ilk ayrilan adimi soyler; iz ayniysa None."""
    tur, adim = "baslamadan", 0
    for eski, yeni in zip_longest(beklenen.splitlines(), bulunan.splitlines(), fillvalue="(yok)"):
        if eski != yeni:
            return f"{tur}, adim {adim}\n  beklenen: {eski}\n  bulunan:  {yeni}"
        tur, adim = (eski, 0) if eski.startswith("TUR ") else (tur, adim + 1)
    return None


def _altin() -> str:
    return lzma.decompress(ALTIN_IZ.read_bytes()).decode() if ALTIN_IZ.is_file() else ""


def iz_yaz(godot: str, neden: str) -> int:
    """Bilerek yapilan kural degisikliginden sonra altin izi yeniler, nedenini yanina ekler."""
    eski, (_, yeni) = _altin(), _kos(godot, EN_AZ_TUR)
    fark = iz_farki(eski, yeni)
    if fark is None:
        print("altin iz ayni, yazilmadi")
        return 0
    turlar = zip_longest(eski.split("TUR ")[1:], yeni.split("TUR ")[1:])
    ayrilan = f"{sum(a != b for a, b in turlar)} tur ayrıldı"
    print(f"altin iz: {ayrilan}; ilk fark: {fark}")
    if not neden:
        print('IZ YAZILMADI: `robot --iz-yaz --neden "<kural neden degisti>"`')
        return 1
    ALTIN_IZ.write_bytes(lzma.compress(yeni.encode(), preset=9))
    with IZ_NEDENLERI.open("a", encoding="utf-8", newline="\n") as f:
        f.write(f"{time.strftime('%Y-%m-%d')} | {ayrilan} | {neden}\n")
    print(f"altin iz yazildi: {ALTIN_IZ}, neden: {IZ_NEDENLERI}")
    return 0


def iz_denetle(iz: str) -> list[str]:
    fark = iz_farki(_altin(), iz)
    ipucu = "bilerek degistirdiysen `robot --iz-yaz --neden`"
    return [f"kural davranisi degisti ({ipucu}): {fark}"] if fark else []


def _paylar(olcum: Olcum) -> str:
    """Iki kisilik oyunda baslayan / oteki / berabere yuzdesi; tek kisilikte `-`."""
    return " / ".join(f"{100 * k / olcum['tur']:.0f}" for k in olcum.get("kazanma") or []) or "-"


def sorunlar(ilk: Olcum, ikinci: Olcum) -> list[str]:
    ad, bulunan = ilk["ad"], []
    if ilk != ikinci:
        bulunan.append(f"{ad}: ayni tohumlar iki kosuda farkli oynadi (belirlenimci degil)")
    if ilk["takilan"]:
        bulunan.append(f"{ad}: {ilk['takilan']} tur takildi")
    ortalama = ilk["puan"] / ilk["tur"]
    if not ilk["en_az"] <= ortalama <= ilk["en_cok"]:
        sinir = f"{ilk['en_az']}-{ilk['en_cok']}"
        bulunan.append(f"{ad}: tur basina puan {ortalama:.1f}, sinir {sinir}")
    kazanma, sinir = ilk.get("kazanma"), ilk.get("en_cok_fark")
    if kazanma and sinir is not None and abs(kazanma[0] - kazanma[1]) * 100 > sinir * ilk["tur"]:
        bulunan.append(f"{ad}: baslayan ile oteki arasi yuzde {sinir}i asti: {_paylar(ilk)}")
    if ilk["farkli"] != ilk["tur"]:
        bulunan.append(f"{ad}: {ilk['tur']} turun yalniz {ilk['farkli']} tanesi farkli")
    return bulunan


def rapor(godot: str, tur: int = ONTANIM_TUR) -> int:
    if tur < EN_AZ_TUR:
        raise gd.GodotHatasi(f"robot: tur {tur}; en az {EN_AZ_TUR} olmali")
    basla = time.monotonic()
    with ThreadPoolExecutor() as havuz:
        (ilk, iz), (ikinci, _) = havuz.map(lambda _: _kos(godot, tur), range(2))
    sure = time.monotonic() - basla
    hatalar = iz_denetle(iz)
    print("| strateji | tur | ortalama puan | ilk / oteki / berabere % | takilan | iz |")
    print("|---|---|---|---|---|---|")
    for a, b in zip(ilk, ikinci, strict=True):
        olculen = f"{a['puan'] / tur:.1f} | {_paylar(a)} | {a['takilan']}"
        print(f"| {a['ad']} | {tur} | {olculen} | {str(a['iz'])[:12]} |")
        hatalar += sorunlar(a, b)
    print(f"robot: {2 * tur * len(ilk)} tur, 2 surec, {sure:.1f} sn")
    for hata in hatalar:
        print(f"ROBOT KIRMIZI: {hata}")
    return 1 if hatalar else 0
