"""`kontrol` disindaki iki olcum: kural testleri bozmayi yakaliyor mu, ekran iki yonde nasil."""

from __future__ import annotations

import json
import os
import re
import shlex
import shutil
import struct
import subprocess
import time
from collections import Counter
from collections.abc import Sequence
from pathlib import Path

from . import godot as gd

# Kabugun kaydi dosyaya yazar ama kaybi oyuncunun kaybidir: o da bozulur.
KURAL = ("src/mantik", "src/kabuk/mantik", "src/kabuk/kayit", "src/his/mantik")
KURAL_TESTI, RAPOR = "tests/unit/mantik", Path("build/boz.json")
GDMUTANT = (
    *("uvx", "--from", "gdmutant==0.1.13", "gdmutant", "run"),
    *("--project", ".", "--runner", "gut", "--tests", f"res://{KURAL_TESTI}"),
    *("--no-require-clean", "--html", "build/boz.html", "--json", RAPOR.as_posix()),
)
EKRANLAR = {"dikey": (390, 844), "yatay": (1280, 720)}
# Kabugun ekranlari: ad -> (en, boy, 1 dp'nin pikseli)
KABUK_EKRANLARI = {"kucuk": (360, 640, 1.0), "uzun": (1080, 2400, 2.625), "yatay": (640, 360, 1.0)}


def _git(*args: str) -> str | None:
    sonuc = subprocess.run(["git", *args], capture_output=True, encoding="utf-8", check=False)
    return None if sonuc.returncode else sonuc.stdout


def boz_kapsami(args: Sequence[str]) -> list[str] | None:
    """Yalniz degisen satirlar mi, hepsi mi (bos liste); None: ne kural ne kural testi degisti.

    Silinen satirda bozulacak satir kalmaz, test degisince kural satiri degismez: ikisi de hepsi.
    """
    taban = args[0] if args else "origin/main"
    fark = ("diff", "-U0", "--no-renames", "--no-color", taban, "--")
    kural, test = _git(*fark, *KURAL), _git(*fark, KURAL_TESTI)
    yeni = _git("ls-files", "--others", "--exclude-standard", "--", *KURAL, KURAL_TESTI)
    if "--hepsi" in args or kural is None or test is None:
        return []
    if not (kural or test or yeni):
        return None
    parcalar = re.findall(r"^@@ -\d+,?(\d*) \+\d+,?(\d*) @@", kural, re.MULTILINE)
    silinen = any(int(eski or 1) > int(yeni_ or 1) for eski, yeni_ in parcalar)
    return [] if yeni or silinen or test else ["--since", taban]


def _parcayi_ayir(args: Sequence[str]) -> tuple[list[str], list[str]]:
    """`--parca k/n`yi gdmutant'in `--shard k/n`sine cevirir, kalani aynen doner."""
    kalan = list(args)
    if "--parca" not in kalan:
        return kalan, []
    yer = kalan.index("--parca")
    parca = kalan[yer + 1 : yer + 2]
    if not parca or not re.fullmatch(r"[1-9]\d*/[1-9]\d*", parca[0]):
        raise gd.GodotHatasi("--parca k/n bicimindedir (ornek: --parca 1/4)")
    return kalan[:yer] + kalan[yer + 2 :], ["--shard", *parca]


def boz(godot: str, args: Sequence[str]) -> int:
    """Kurallari tek tek bozar; kural testi fark etmezse kirmizi. `--hepsi` ya da `[taban]`.

    `--parca k/n` bozmalarin n'de birini kosar: uzun kosu bolunur, hepsi yesilse butunu yesildir.
    """
    args, parca = _parcayi_ayir(args)
    kapsam = boz_kapsami(args)
    if kapsam is None:
        print("boz: bozulacak kural degismedi (hepsi icin `boz --hepsi`)")
        return 0
    yerler = [k for k in KURAL if Path(k).is_dir()]
    isci = str(min(4, os.cpu_count() or 2))
    komut = [*GDMUTANT, *yerler, "--godot", godot, "--jobs", isci, *parca]
    print(f"+ {shlex.join([*komut, *kapsam])}", flush=True)
    RAPOR.unlink(missing_ok=True)
    basla = time.monotonic()
    if kod := subprocess.run([*komut, *kapsam], env=gd.ORTAM, check=False).returncode:
        return kod
    sayim = boz_sayimi(RAPOR.read_text(encoding="utf-8")) if RAPOR.is_file() else Counter()
    if kapsam and not sayim:  # ornegin yalniz yorum degisti
        return boz(godot, ["--hepsi", *parca])
    yakalanan = sayim["Killed"] + sayim["Timeout"]
    kotu = sayim.total() - yakalanan - sayim["Ignored"]
    print(f"boz: {sayim.total()} bozma {dict(sayim)}, {time.monotonic() - basla:.0f} sn")
    if kotu or not yakalanan:
        neden = f"{kotu} bozma yakalanmadi ya da kosamadi" if kotu else "hicbir bozma sinanmadi"
        print(f"BOZ KIRMIZI: {neden}")
        return 1
    return 0


def boz_sayimi(rapor: str) -> Counter[str]:
    """gdmutant yasayan ve kosamayan bozmada da 0 doner; hukum JSON raporundan okunur."""
    bozmalar = [b for dosya in json.loads(rapor)["files"].values() for b in dosya["mutants"]]
    return Counter(
        "Gerekcesiz" if b["status"] == "Ignored" and not b.get("statusReason") else b["status"]
        for b in bozmalar
    )


def png_boyutu(yol: Path) -> tuple[int, int]:
    en, boy = struct.unpack(">II", yol.read_bytes()[16:24])
    return en, boy


def goruntu(godot: str) -> int:
    """build/goruntu/{dikey,yatay}.png ve kabuk/; ekrani olmayan makinede kosmaz."""
    return oyun_goruntusu(godot) or kabuk_goruntusu(godot)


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
