"""`kontrol` disindaki iki olcum: kural testleri bozmayi yakaliyor mu, ekran iki yonde nasil."""

from __future__ import annotations

import json
import os
import shlex
import struct
import subprocess
import time
from collections import Counter
from collections.abc import Sequence
from pathlib import Path

from . import godot as gd

GDMUTANT = (
    *("uvx", "--from", "gdmutant==0.1.13", "gdmutant", "run", "src/mantik"),
    *("--project", ".", "--runner", "gut", "--tests", "res://tests/unit/mantik"),
    *("--no-require-clean", "--html", "build/boz.html", "--json", "build/boz.json"),
)
EKRANLAR = {"dikey": (390, 844), "yatay": (1280, 720)}


def taban() -> str:
    """`boz` neyle karsilastirir: ana dal; yoksa son commit."""
    dogrula = ["git", "rev-parse", "--verify", "--quiet"]
    for dal in ("origin/main", "main"):
        if not subprocess.run([*dogrula, dal], capture_output=True, check=False).returncode:
            return dal
    return "HEAD"


def boz(godot: str, args: Sequence[str]) -> int:
    """Kurallari tek tek bozar; kural testi fark etmezse kirmizi. `--hepsi` ya da `[taban]`."""
    kapsam = [] if "--hepsi" in args else ["--since", args[0] if args else taban()]
    komut = [*GDMUTANT, "--godot", godot, "--jobs", str(os.cpu_count() or 2), *kapsam]
    print(f"+ {shlex.join(komut)}", flush=True)
    rapor = Path("build/boz.json")
    rapor.unlink(missing_ok=True)
    basla = time.monotonic()
    if kod := subprocess.run(komut, check=False).returncode:
        return kod
    sayim = boz_sayimi(rapor.read_text(encoding="utf-8")) if rapor.is_file() else Counter()
    yasayan = sayim["Survived"] + sayim["NoCoverage"]
    print(f"boz: {sayim.total()} bozma, {yasayan} yasiyor, {time.monotonic() - basla:.0f} sn")
    return 1 if yasayan else 0


def boz_sayimi(rapor: str) -> Counter[str]:
    """gdmutant yasayan bozmada da 0 doner; hukum JSON raporundan okunur."""
    dosyalar = json.loads(rapor)["files"].values()
    return Counter(b["status"] for dosya in dosyalar for b in dosya["mutants"])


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
