"""`boz`: kurallari tek tek bozar; kural testi fark etmeyen her bozma kirmizidir.

gdmutant dosyayi yerinde bozabilir ve yarida kesilirse bozuk birakir. Bu yuzden proje once gecici
bir klasore kopyalanir: calisma agacina hic yazilmaz, yalniz rapor (build/boz.*) geri gelir.
"""

from __future__ import annotations

import json
import os
import re
import shlex
import shutil
import subprocess
import tempfile
import time
from collections import Counter
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from pathlib import Path

from . import godot as gd

# Kabugun kaydi dosyaya yazar ama kaybi oyuncunun kaybidir: o da bozulur.
KURAL = (
    *("src/mantik", "src/kabuk/mantik", "src/kabuk/kayit", "src/his/mantik"),
    "tests/denetim",
)
KURAL_TESTI, RAPOR = "tests/unit/mantik", Path("build/boz.json")
GDMUTANT = (
    *("uvx", "--from", "gdmutant==0.1.13", "gdmutant", "run"),
    *("--project", ".", "--runner", "gut", "--tests", f"res://{KURAL_TESTI}"),
    *("--no-require-clean", "--html", "build/boz.html", "--json", RAPOR.as_posix()),
)
# Kopyaya girmeyenler: testin gormedigi, buyuk ya da makineye bagli klasorler
KOPYASIZ = shutil.ignore_patterns(".git", ".venv", ".arac", ".iz", "build", "__pycache__")
EN_COK_IS = 4  # ayni anda acilan Godot; `--is n` degistirir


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


def _cikar(args: list[str], ad: str, bicim: str, ornek: str) -> str | None:
    """`ad deger` ciftini args'tan cikarir ve degeri doner; yoksa None."""
    if ad not in args:
        return None
    yer = args.index(ad)
    deger = "".join(args[yer + 1 : yer + 2])
    if not re.fullmatch(bicim, deger):
        raise gd.GodotHatasi(f"{ad} {ornek} bicimindedir")
    del args[yer : yer + 2]
    return deger


def secenekler(args: Sequence[str]) -> tuple[list[str], list[str]]:
    """`--is n` ve `--parca k/n`yi gdmutant'in bayraklarina cevirir; kalan args aynen doner."""
    kalan = list(args)
    parca = _cikar(kalan, "--parca", r"[1-9]\d*/[1-9]\d*", "k/n (ornek: --parca 1/4)")
    isci = _cikar(kalan, "--is", r"[1-9]\d*", "n (ornek: --is 2)")
    isci = isci or str(min(EN_COK_IS, os.cpu_count() or 1))
    return kalan, ["--jobs", isci, *(["--shard", parca] if parca else [])]


def _git_kopyasi(agac: Path, taban: str) -> list[str]:
    """Kopyada yalniz `--since` icin git: nesneler asil depodan okunur, ona hicbir sey yazilmaz.

    gdmutant GIT_DIR'i yok saydigi icin kopyanin kendi .git'i olmalidir.
    """
    commit = (_git("rev-parse", "--verify", f"{taban}^{{commit}}") or "").strip()
    nesneler = Path((_git("rev-parse", "--git-path", "objects") or "").strip()).resolve()
    _git("init", "-q", str(agac))
    baska = agac / ".git/objects/info/alternates"
    baska.write_text(f"{nesneler.as_posix()}\n", encoding="utf-8", newline="\n")
    if _git("-C", str(agac), "read-tree", commit) is None:
        raise gd.GodotHatasi(f"boz: {taban} kopyada acilmadi")
    return ["--since", commit]


@contextmanager
def _kopya(kapsam: Sequence[str]) -> Iterator[tuple[Path, list[str]]]:
    """Projenin gecici kopyasi ve orada gecerli kapsam."""
    onek = (_git("rev-parse", "--show-prefix") or "").strip()
    with tempfile.TemporaryDirectory(prefix="boz-", ignore_cleanup_errors=True) as gecici:
        agac = Path(gecici).resolve() / "proje"
        shutil.copytree(".", agac / onek, ignore=KOPYASIZ)
        (agac / onek / "build").mkdir()
        yield agac / onek, _git_kopyasi(agac, kapsam[-1]) if kapsam else []


def _gdmutant(komut: Sequence[str], kapsam: Sequence[str]) -> int:
    print(f"+ {shlex.join([*komut, *kapsam])}", flush=True)
    RAPOR.unlink(missing_ok=True)
    with _kopya(kapsam) as (dizin, dar):
        kod = subprocess.run([*komut, *dar], cwd=dizin, env=gd.ORTAM, check=False).returncode
        RAPOR.parent.mkdir(exist_ok=True)
        for rapor in (RAPOR, RAPOR.with_suffix(".html")):
            if (dizin / rapor).is_file():
                shutil.copyfile(dizin / rapor, rapor)
    return kod


def boz(godot: str, args: Sequence[str]) -> int:
    """`--hepsi` ya da `[taban]`; `--is n` ayni anda en cok kac Godot acilacagini soyler.

    `--parca k/n` bozmalarin n'de birini kosar: uzun kosu bolunur, hepsi yesilse butunu yesildir.
    """
    kalan, bayraklar = secenekler(args)
    kapsam = boz_kapsami(kalan)
    if kapsam is None:
        print("boz: bozulacak kural degismedi (hepsi icin `boz --hepsi`)")
        return 0
    yerler = [k for k in KURAL if Path(k).is_dir()]
    yol = str(Path(godot).resolve()) if Path(godot).is_file() else godot
    basla = time.monotonic()
    if kod := _gdmutant([*GDMUTANT, *yerler, "--godot", yol, *bayraklar], kapsam):
        return kod
    sayim = boz_sayimi(RAPOR.read_text(encoding="utf-8")) if RAPOR.is_file() else Counter()
    if kapsam and not sayim:  # ornegin yalniz yorum degisti
        return boz(godot, ["--hepsi", *args])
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
