"""Sinir kapisi: import-linter'i calistirir; cikis kodu VE taranan dosya sayisi birlikte denetlenir.

Sessiz yesil yoktur. Su durumlarin hepsinde cikis 1 olur:
- import-linter sifirdan farkli cikti (sozlesme kirik ya da arac hatasi),
- `Analyzed N files` satirinda N = 0 (kapi hicbir seyi denetlemiyor),
- bu satir bulunamadi / ayristirilamadi (arac surumu degismis olabilir).

Surum `uv.lock` ile sabittir; cikti bicimi degisirse bu kapi bilerek kirilir.
Kullanim: python scripts/sinir.py
"""

import re
import shutil
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path

ANALYZED = re.compile(r"^Analyzed (\d+) files?, \d+ dependenc(?:y|ies)\.$", re.MULTILINE)
COMMAND = "lint-imports"


def parse_analyzed(output: str) -> int | None:
    """`Analyzed N files, M dependencies.` satirindan N'i okur; yoksa None."""
    match = ANALYZED.search(output)
    return None if match is None else int(match.group(1))


def evaluate(returncode: int, output: str) -> list[str]:
    """Kapinin kirilma nedenlerini dondurur; bos liste = yesil."""
    problems: list[str] = []
    if returncode != 0:
        problems.append(f"{COMMAND} cikis kodu {returncode} (sozlesme kirik ya da arac hatasi)")
    analyzed = parse_analyzed(output)
    if analyzed is None:
        problems.append("'Analyzed N files' satiri bulunamadi: cikti bicimi degismis olabilir")
    elif analyzed == 0:
        problems.append("taranan dosya sayisi 0: kapi hicbir seyi denetlemiyor (root_package?)")
    return problems


def run(command: Sequence[str]) -> tuple[int, str]:
    """Komutu calistirir; (cikis kodu, stdout+stderr) dondurur."""
    done = subprocess.run(command, capture_output=True, text=True, check=False)
    return done.returncode, done.stdout + done.stderr


def main() -> int:
    yerel = Path(sys.executable).parent / COMMAND  # venv'i etkinlestirmeden de bulunur
    executable = str(yerel) if yerel.is_file() else shutil.which(COMMAND)
    if executable is None:
        sys.stderr.write(f"HATA: {COMMAND} bulunamadi (python3 betikler/gorev.py kur)\n")
        return 1
    returncode, output = run([executable])
    sys.stdout.write(output)
    problems = evaluate(returncode, output)
    for problem in problems:
        sys.stderr.write(f"SINIR KAPISI KIRMIZI: {problem}\n")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
