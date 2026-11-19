"""Godot, GUT ve butler yardimcilari (stdlib). gorev.py cagirir; testler tests/py altinda.

Surumler ve ozetler burada sabittir (tek kaynak): Godot ikilisi ve disa aktarim sablonlari
resmi SHA512-SUMS.txt ile, GUT etiket arsivi sha256 ile dogrulanir.
"""

from __future__ import annotations

import hashlib
import io
import os
import re
import shutil
import subprocess
import urllib.request
import zipfile
from pathlib import Path

GODOT_SURUM = "4.7.2"
GODOT_INDIR = f"https://github.com/godotengine/godot/releases/download/{GODOT_SURUM}-stable/"
GODOT_ZIP = f"Godot_v{GODOT_SURUM}-stable_linux.x86_64.zip"
GODOT_ZIP_SHA512 = (
    "9aa00f7a605200940bce3027a567b782f49bd8e940dd06ae9e987bd65aee1b14"
    "67edd56ed84fcdcbdd44354bf613bdbb4e5d2913e925850368e150c59ed54c65"
)
SABLON_TPZ = f"Godot_v{GODOT_SURUM}-stable_export_templates.tpz"
SABLON_TPZ_SHA512 = (
    "ca4d71c4d7b81dfc15d1a98baa07534aa95b03fdda78a0075b06672e1648d2e5"
    "f40980c9adc28d23e1b92e732ee7bf3461997aa804af74ec2fcd7a93ccb84079"
)
GUT_SURUM = "9.7.1"
GUT_URL = f"https://github.com/bitwes/Gut/archive/refs/tags/v{GUT_SURUM}.zip"
GUT_SHA256 = "14969aa46adc84aa08cdd21b9f6d1a64addd92ae60b36f02d0521ed305aa4086"
ARAC = Path(".arac")
YER_TUTUCU = "‹"
SURUM_RE = re.compile(r'^config/version="([^"]*)"', re.M)
SEMVER_RE = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")


class GodotHatasi(Exception):
    """Kullaniciya yazilacak hata."""


def ana_surum(surum: str) -> str:
    """'4.7.2.stable.official' -> '4.7'."""
    return ".".join(surum.split(".")[:2])


def godot_bul() -> str | None:
    """GODOT ortam degiskeni, PATH'te godot4/godot, sonra .arac altindaki indirilmis ikili."""
    aday = os.environ.get("GODOT")
    if aday:
        return aday if shutil.which(aday) else None
    for ad in ("godot4", "godot"):
        yol = shutil.which(ad)
        if yol:
            return yol
    yerel = ARAC / f"Godot_v{GODOT_SURUM}-stable_linux.x86_64"
    return str(yerel.resolve()) if yerel.is_file() else None


def godot_surumu(godot: str) -> str:
    sonuc = subprocess.run([godot, "--version"], capture_output=True, text=True, check=False)
    return sonuc.stdout.strip().splitlines()[-1] if sonuc.stdout.strip() else ""


def oyun_surumu(proje: Path = Path("project.godot")) -> str:
    """Oyun surumu tek kaynak: project.godot [application] config/version."""
    m = SURUM_RE.search(proje.read_text(encoding="utf-8"))
    if not m:
        raise GodotHatasi("project.godot'ta config/version yok")
    return m.group(1)


def _indir(url: str) -> bytes:
    with urllib.request.urlopen(url, timeout=600) as yanit:  # noqa: S310 (sabit https adresi)
        return yanit.read()


def ozet_dogrula(veri: bytes, beklenen: str, algoritma: str) -> None:
    gercek = hashlib.new(algoritma, veri).hexdigest()
    if gercek != beklenen:
        raise GodotHatasi(f"{algoritma} uyusmuyor: {gercek} != {beklenen}")


def gut_kur(hedef: Path = Path("addons/gut")) -> str:
    """GUT'u sabit etiket arsivinden addons/gut altina kurar (zaten o surumse dokunmaz)."""
    cfg = hedef / "plugin.cfg"
    if cfg.is_file() and f'version="{GUT_SURUM}"' in cfg.read_text(encoding="utf-8"):
        return f"GUT {GUT_SURUM} zaten kurulu"
    veri = _indir(GUT_URL)
    ozet_dogrula(veri, GUT_SHA256, "sha256")
    onek = f"Gut-{GUT_SURUM}/addons/gut/"
    shutil.rmtree(hedef, ignore_errors=True)
    with zipfile.ZipFile(io.BytesIO(veri)) as arsiv:
        for ad in arsiv.namelist():
            if not ad.startswith(onek) or ad.endswith("/"):
                continue
            yol = hedef / ad.removeprefix(onek)
            yol.parent.mkdir(parents=True, exist_ok=True)
            yol.write_bytes(arsiv.read(ad))
    return f"GUT {GUT_SURUM} kuruldu: {hedef}"


def godot_kur(sablonlar: bool = False) -> str:
    """CI icin: Godot ikilisini .arac altina, istenirse disa aktarim sablonlarini kullanici dizinine kurar."""
    ikili = ARAC / f"Godot_v{GODOT_SURUM}-stable_linux.x86_64"
    if not ikili.is_file():
        veri = _indir(GODOT_INDIR + GODOT_ZIP)
        ozet_dogrula(veri, GODOT_ZIP_SHA512, "sha512")
        ARAC.mkdir(exist_ok=True)
        with zipfile.ZipFile(io.BytesIO(veri)) as arsiv:
            arsiv.extract(ikili.name, ARAC)
        ikili.chmod(0o755)
    if sablonlar:
        _sablon_kur()
    return f"Godot {GODOT_SURUM}: {ikili}"


def sablon_dizini() -> Path:
    veri = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    return veri / "godot" / "export_templates" / f"{GODOT_SURUM}.stable"


def _sablon_kur() -> None:
    hedef = sablon_dizini()
    if (hedef / "linux_release.x86_64").is_file():
        return
    veri = _indir(GODOT_INDIR + SABLON_TPZ)
    ozet_dogrula(veri, SABLON_TPZ_SHA512, "sha512")
    hedef.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(veri)) as arsiv:
        for ad in arsiv.namelist():
            if ad.startswith("templates/") and not ad.endswith("/"):
                (hedef / ad.removeprefix("templates/")).write_bytes(arsiv.read(ad))


def butler_komutlari(hedef: str, surum: str) -> list[list[str]]:
    """Yayin komutlari (yalniz hazirlanir; yayinla --onayla olmadan kosmaz)."""
    if YER_TUTUCU in hedef:
        raise GodotHatasi(f"itch hedefi yer tutucu: {hedef} (.copier-answers.yml itch_hedef, copier update)")
    if not SEMVER_RE.match(surum):
        raise GodotHatasi(f"surum semver degil: {surum}")
    return [
        ["butler", "push", f"build/{kanal}", f"{hedef}:{kanal}", "--userversion", surum]
        for kanal in ("linux", "windows")
    ]
