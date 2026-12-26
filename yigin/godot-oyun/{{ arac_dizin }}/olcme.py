"""`kontrol` disindaki iki olcum: kural testleri bozmayi yakaliyor mu, ekran iki yonde nasil."""

from __future__ import annotations

import json
import os
import re
import shlex
import struct
import subprocess
import time
from collections import Counter
from collections.abc import Sequence
from pathlib import Path

from . import godot as gd

KURAL, KURAL_TESTI, RAPOR = "src/mantik", "tests/unit/mantik", Path("build/boz.json")
GDMUTANT = (
    *("uvx", "--from", "gdmutant==0.1.13", "gdmutant", "run", KURAL),
    *("--project", ".", "--runner", "gut", "--tests", f"res://{KURAL_TESTI}"),
    *("--no-require-clean", "--html", "build/boz.html", "--json", RAPOR.as_posix()),
)
EKRANLAR = {"dikey": (390, 844), "yatay": (1280, 720)}


def _git(*args: str) -> str | None:
    sonuc = subprocess.run(["git", *args], capture_output=True, encoding="utf-8", check=False)
    return None if sonuc.returncode else sonuc.stdout


def boz_kapsami(args: Sequence[str]) -> list[str] | None:
    """Yalniz degisen satirlar mi, hepsi mi (bos liste); None: ne kural ne kural testi degisti.

    Silinen satirda bozulacak satir kalmaz; test zayiflayinca kural satiri degismez: ikisi de hepsi.
    """
    taban = args[0] if args else "origin/main"
    kural = _git("diff", "-U0", taban, "--", KURAL)
    test = _git("diff", "-U0", taban, "--", KURAL_TESTI)
    yeni = _git("ls-files", "--others", "--exclude-standard", "--", KURAL, KURAL_TESTI)
    if "--hepsi" in args or kural is None or test is None:
        return []
    if not (kural or test or yeni):
        return None
    parcalar = re.findall(r"^@@ -\d+,?(\d*) \+\d+,?(\d*) @@", kural, re.MULTILINE)
    silinen = any(int(eski or 1) > int(yeni_ or 1) for eski, yeni_ in parcalar)
    zayif = re.search(r"^-(?!--)", test, re.MULTILINE)
    return [] if yeni or silinen or zayif or not kural else ["--since", taban]


def boz(godot: str, args: Sequence[str]) -> int:
    """Kurallari tek tek bozar; kural testi fark etmezse kirmizi. `--hepsi` ya da `[taban]`."""
    kapsam = boz_kapsami(args)
    if kapsam is None:
        print("boz: bozulacak kural degismedi (hepsi icin `boz --hepsi`)")
        return 0
    komut = [*GDMUTANT, "--godot", godot, "--jobs", str(min(6, os.cpu_count() or 2))]
    print(f"+ {shlex.join([*komut, *kapsam])}", flush=True)
    RAPOR.unlink(missing_ok=True)
    basla = time.monotonic()
    if kod := subprocess.run([*komut, *kapsam], env=gd.ORTAM, check=False).returncode:
        return kod
    sayim = boz_sayimi(RAPOR.read_text(encoding="utf-8")) if RAPOR.is_file() else Counter()
    if kapsam and not sayim:  # ornegin yalniz yorum degisti
        return boz(godot, ["--hepsi"])
    kotu = sayim.total() - sum(sayim[d] for d in ("Killed", "Timeout", "Ignored"))
    print(f"boz: {sayim.total()} bozma {dict(sayim)}, {time.monotonic() - basla:.0f} sn")
    if kotu or not sayim:
        neden = f"{kotu} bozma yakalanmadi ya da kosamadi" if sayim else "rapor yok ya da bos"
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
    """build/goruntu/{dikey,yatay}.png; ekrani olmayan makinede kosmaz."""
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
