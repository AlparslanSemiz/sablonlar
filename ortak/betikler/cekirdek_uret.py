"""Test yardimcisi: cekirdek seviyesini calisma agacindan copier ile gecici dizine uretir (onbellekli)."""

import os
import shlex
import shutil
import subprocess
import tempfile
from pathlib import Path

KOK = Path(__file__).resolve().parents[2]
GIT_AYAR = ["-c", "user.name=sablon test", "-c", "user.email=sablon@example.invalid",
            "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null"]  # fmt: skip
_ONBELLEK: dict[str, Path] = {}


def copier_komutu() -> list[str]:
    if os.environ.get("COPIER"):
        return shlex.split(os.environ["COPIER"])
    for satir in (KOK / "copier.yml").read_text(encoding="utf-8").splitlines():
        if satir.startswith("_min_copier_version:"):
            return ["uvx", f"copier@{satir.split(':', 1)[1].strip().strip(chr(34))}"]
    msg = "copier.yml'de _min_copier_version yok"
    raise RuntimeError(msg)


def _git(dizin: Path, *args: str) -> None:
    subprocess.run(["git", *GIT_AYAR, "-C", str(dizin), *args], check=True, capture_output=True)


def uret(ad: str = "deneme") -> Path:
    """Calisma agaci -> gecici sablon kopyasi (etiket v0.0.1) -> cekirdek urunu; yolu dondurur."""
    if ad in _ONBELLEK:
        return _ONBELLEK[ad]
    kok = Path(tempfile.mkdtemp(prefix="cekirdek-test-"))
    sablon, urun = kok / "sablon", kok / "urun"
    sablon.mkdir()
    dosyalar = subprocess.run(
        ["git", "-C", str(KOK), "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        check=True, capture_output=True, text=True,
    ).stdout  # fmt: skip
    for yol in filter(None, dosyalar.split("\0")):
        if (KOK / yol).is_file():
            (sablon / yol).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(KOK / yol, sablon / yol)
    _git(sablon, "init", "-q")
    _git(sablon, "add", "-A")
    _git(sablon, "commit", "-q", "-m", "sablon")
    _git(sablon, "tag", "v0.0.1")
    subprocess.run(
        [*copier_komutu(), "copy", "--vcs-ref", "v0.0.1", "--defaults", "--data", "yigin=python-cli",
         "--data", "seviye=cekirdek", "--data", f"ad={ad}", str(sablon), str(urun)],
        check=True, capture_output=True, text=True,
    )  # fmt: skip
    _git(urun, "init", "-q")
    _ONBELLEK[ad] = urun
    return urun


def temizle() -> None:
    for urun in _ONBELLEK.values():
        shutil.rmtree(urun.parent, ignore_errors=True)
    _ONBELLEK.clear()
