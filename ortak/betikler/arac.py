#!/usr/bin/env python3
"""CI araclarini (actionlint, zizmor, oasdiff, gitleaks) sabit surum ve sha256 ile indirip kosar.

Kullanim: python3 arac.py <actionlint|zizmor|oasdiff|gitleaks> [argumanlar...]
          python3 arac.py --dizin <arac>   (indirir, ikilinin dizinini yazar; ornek: >> "$GITHUB_PATH")

Yalniz linux-x64 icin. Arsiv ${XDG_CACHE_HOME:-~/.cache}/sablonlar-araclar altina iner; sha256
uyusmazsa (indirme bozuk ya da arsiv degismis) cikis 1 olur ve bozuk dosya kullanilmaz. Aracin
cikis kodu aynen doner. Surum ya da sha256 guncellemek: yeni arsivi indirip `sha256sum` ile hesapla,
ikisini birlikte degistir
(gitleaks surumu ve ozeti ortak/gitleaks.env ile ayni kalir; tutarlilik.test.mjs denetler).
zizmor yalniz `--offline` ile cagrilir (GitHub token gerekmez); bu betik argumanlara karismaz.
Stdlib disinda bagimlilik yoktur (K36: shell yerine Python).
"""

from __future__ import annotations

import hashlib
import os
import shutil
import sys
import tarfile
import tempfile
import urllib.request
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Arac:
    surum: str
    sha256: str
    url: str


GH = "https://github.com"
ARACLAR: dict[str, Arac] = {
    "actionlint": Arac(
        "1.7.12",
        "8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8",
        GH + "/rhysd/actionlint/releases/download/v{surum}/actionlint_{surum}_linux_amd64.tar.gz",
    ),
    "zizmor": Arac(
        "1.32.0",
        "bb110cc765eca9cd7efb2e284a956be5974c60027b0970f16397d86208a9957b",
        GH + "/zizmorcore/zizmor/releases/download/v{surum}/zizmor-x86_64-unknown-linux-gnu.tar.gz",
    ),
    "oasdiff": Arac(
        "1.39.0",
        "71a85930728f367a2086077b7ae1411319421549d18473a3e8258b6451520433",
        GH + "/oasdiff/oasdiff/releases/download/v{surum}/oasdiff_{surum}_linux_amd64.tar.gz",
    ),
    "gitleaks": Arac(
        "8.30.1",
        "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
        GH + "/gitleaks/gitleaks/releases/download/v{surum}/gitleaks_{surum}_linux_x64.tar.gz",
    ),
}
KULLANIM = "kullanim: arac.py <actionlint|zizmor|oasdiff|gitleaks> [argumanlar...]"


class AracError(Exception):
    """Indirme, dogrulama ya da acma hatasi (cikis 1)."""


def onbellek_dizini(env: Mapping[str, str] | None = None) -> Path:
    ortam: Mapping[str, str] = os.environ if env is None else env
    ev = ortam.get("HOME") or str(Path.home())
    taban = ortam.get("XDG_CACHE_HOME") or str(Path(ev) / ".cache")
    return Path(taban) / "sablonlar-araclar"


def sha256(yol: Path) -> str:
    h = hashlib.sha256()
    with yol.open("rb") as f:
        for parca in iter(lambda: f.read(1 << 20), b""):
            h.update(parca)
    return h.hexdigest()


def indir(url: str, hedef: Path) -> None:
    """URL'yi hedefe indirir (2 yeniden deneme, 180 sn ust sinir); testlerde degistirilir."""
    son: Exception | None = None
    for _ in range(3):
        try:
            with urllib.request.urlopen(url, timeout=180) as yanit, hedef.open("wb") as f:
                shutil.copyfileobj(yanit, f)
            return
        except OSError as e:
            son = e
    raise AracError(f"indirilemedi: {url} ({son})")


def hazirla(ad: str, onbellek: Path) -> Path:
    """Aracin dogrulanmis ikilisinin yolunu doner; gerekirse indirir ve acar."""
    arac = ARACLAR[ad]
    arsiv = onbellek / f"{ad}-{arac.surum}.tar.gz"
    dizin = onbellek / f"{ad}-{arac.surum}"
    ikili = dizin / ad
    calisir = ikili.is_file() and os.access(ikili, os.X_OK)
    if calisir and arsiv.is_file() and sha256(arsiv) == arac.sha256:
        return ikili
    shutil.rmtree(dizin, ignore_errors=True)
    arsiv.unlink(missing_ok=True)
    onbellek.mkdir(parents=True, exist_ok=True)
    url = arac.url.format(surum=arac.surum)
    fd, gecici_ad = tempfile.mkstemp(prefix=f"{ad}.", dir=onbellek)
    os.close(fd)
    gecici = Path(gecici_ad)
    try:
        try:
            indir(url, gecici)
        except AracError as e:
            raise AracError(f"{ad} {arac.surum} indirilemedi: {url}") from e
        bulunan = sha256(gecici)
        if bulunan != arac.sha256:
            fark = f"beklenen {arac.sha256}, bulunan {bulunan}"
            raise AracError(f"{ad} {arac.surum}: sha256 uyusmuyor ({fark})")
        gecici.replace(arsiv)
    finally:
        gecici.unlink(missing_ok=True)
    dizin.mkdir(parents=True, exist_ok=True)
    try:
        with tarfile.open(arsiv, "r:gz") as tar:
            tar.extract(ad, dizin, filter="data")
    except (tarfile.TarError, KeyError, OSError) as e:
        shutil.rmtree(dizin, ignore_errors=True)
        raise AracError(f"{ad} arsivi acilamadi") from e
    ikili.chmod(0o755)
    return ikili


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if not argv:
        sys.stderr.write(f"arac.py: {KULLANIM}\n")
        return 1
    dizin = argv[0] == "--dizin"
    ad, *argumanlar = argv[1:] if dizin and len(argv) > 1 else argv
    if ad not in ARACLAR:
        sys.stderr.write(f"arac.py: bilinmeyen arac: {ad} ({', '.join(ARACLAR)})\n")
        return 1
    try:
        ikili = hazirla(ad, onbellek_dizini())
    except AracError as e:
        sys.stderr.write(f"arac.py: {e}\n")
        return 1
    if dizin:
        sys.stdout.write(f"{ikili.parent}\n")
        return 0
    sys.stdout.flush()
    os.execv(ikili, [str(ikili), *argumanlar])
    return 0  # erisilmez


if __name__ == "__main__":
    sys.exit(main())
