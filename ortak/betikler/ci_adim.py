#!/usr/bin/env python3
"""node-kontrol ve python-kontrol is akislarinin cok adimli isleri (K36: CI'da tek satir cagri).

Kullanim:
  python3 scripts/ci_adim.py kapi      check_gates (PR'da taban dal .kapi-taban.json ile)
                                       + mimari_denetim
  python3 scripts/ci_adim.py oasdiff   PR'da taban daldaki OpenAPI dosyasiyla oasdiff breaking
                                       (tabanda dosya yoksa atlanir)

Ortam: TABAN_DALI (github.base_ref; bossa taban karsilastirmasi yok), OPENAPI_DOSYA (oasdiff icin),
RUNNER_TEMP (gecici dosyalar; yoksa sistem gecici dizini). Cikis kodu ilk kirmizi adiminkidir.
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from collections.abc import Callable
from pathlib import Path

Kos = Callable[[list[str]], int]
BETIKLER = Path(__file__).resolve().parent


def kos(argv: list[str]) -> int:
    return subprocess.run(argv, check=False).returncode


def taban_dosyasi(dal: str, yol: str, hedef: Path) -> bool:
    """`origin/<dal>:<yol>` icerigini hedefe yazar; dalda dosya yoksa False."""
    if not dal:
        return False
    r = subprocess.run(["git", "show", f"origin/{dal}:{yol}"], capture_output=True, check=False)
    if r.returncode != 0:
        return False
    hedef.write_bytes(r.stdout)
    return True


def gecici_dizin(env: dict[str, str]) -> Path:
    return Path(env.get("RUNNER_TEMP") or tempfile.gettempdir())


def kapi(
    env: dict[str, str], kos: Kos = kos, taban: Callable[[str, str, Path], bool] = taban_dosyasi
) -> int:
    onceki = gecici_dizin(env) / "onceki-taban.json"
    ek = (
        ["--onceki-taban", str(onceki)]
        if taban(env.get("TABAN_DALI", ""), ".kapi-taban.json", onceki)
        else []
    )
    for komut in (
        [sys.executable, str(BETIKLER / "check_gates.py"), *ek],
        [sys.executable, str(BETIKLER / "mimari_denetim.py")],
    ):
        kod = kos(komut)
        if kod != 0:
            return kod
    return 0


def oasdiff(
    env: dict[str, str], kos: Kos = kos, taban: Callable[[str, str, Path], bool] = taban_dosyasi
) -> int:
    dosya, dal = env.get("OPENAPI_DOSYA", ""), env.get("TABAN_DALI", "")
    if not dosya:
        sys.stdout.write("oasdiff atlandi: OPENAPI_DOSYA bos\n")
        return 0
    hedef = gecici_dizin(env) / "openapi-taban.json"
    if not taban(dal, dosya, hedef):
        sys.stdout.write(f"oasdiff atlandi: taban dalda ({dal}) {dosya} yok (ilk eklenme)\n")
        return 0
    return kos(
        [
            sys.executable,
            str(BETIKLER / "arac.py"),
            "oasdiff",
            "breaking",
            "--fail-on",
            "ERR",
            str(hedef),
            dosya,
        ]
    )


ADIMLAR = {"kapi": kapi, "oasdiff": oasdiff}


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if len(argv) != 1 or argv[0] not in ADIMLAR:
        sys.stderr.write(f"kullanim: ci_adim.py <{'|'.join(ADIMLAR)}>\n")
        return 2
    return ADIMLAR[argv[0]](dict(os.environ))


if __name__ == "__main__":
    sys.exit(main())
