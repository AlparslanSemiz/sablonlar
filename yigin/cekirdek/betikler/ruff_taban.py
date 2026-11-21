"""Ruff taban kapisi: PLR0913 (parametre), PLR0917 (konumsal parametre), PLR1702 (ic ice blok).

Kurallar `ruff check --preview --select ... --output-format json` ile ayrica kosulur.
Bugunku ihlaller
`.kapi-taban.json` `ihlaller.ruff` altinda "dosya:KOD" -> sayi olarak tutulur ve yalniz azalabilir
(`--yaz` dusurur, artisi reddeder). Cekirdekte taban bostur: her ihlal kirmizidir.
Kullanim: python betikler/ruff_taban.py [--repo .] [--yaz]
"""

import argparse
import json
import subprocess
import sys
from collections import Counter
from collections.abc import Sequence
from pathlib import Path

KURALLAR = "PLR0913,PLR0917,PLR1702"
TABAN = ".kapi-taban.json"
KOKLER = ("src", "betikler", "ajan", "testler")


def bulgular(repo: Path) -> Counter[str]:
    """'dosya:KOD' -> sayi; ruff 0/1 disinda cikarsa RuntimeError."""
    ruff = Path(sys.executable).parent / "ruff"
    kokler = [k for k in KOKLER if (repo / k).is_dir()]
    komut = [
        str(ruff),
        "check",
        "--preview",
        "--select",
        KURALLAR,
        "--output-format",
        "json",
        "--no-cache",
        *kokler,
    ]
    bitti = subprocess.run(komut, cwd=repo, capture_output=True, text=True, check=False)
    if bitti.returncode not in (0, 1):
        raise RuntimeError(f"ruff cikis {bitti.returncode}: {bitti.stderr.strip()}")
    sayim: Counter[str] = Counter()
    for d in json.loads(bitti.stdout or "[]"):
        yol = Path(d["filename"]).resolve().relative_to(repo.resolve()).as_posix()
        sayim[f"{yol}:{d['code']}"] += 1
    return sayim


def taban_oku(yol: Path) -> dict[str, int]:
    if not yol.is_file():
        return {}
    kayit = json.loads(yol.read_text(encoding="utf-8"))
    return dict(kayit.get("ihlaller", {}).get("ruff", {}))


def taban_yaz(yol: Path, sayim: Counter[str]) -> None:
    kayit = json.loads(yol.read_text(encoding="utf-8")) if yol.is_file() else {}
    kayit.setdefault("ihlaller", {})["ruff"] = dict(sorted(sayim.items()))
    yol.write_text(json.dumps(kayit, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main(argv: Sequence[str] | None = None) -> int:
    ayristirici = argparse.ArgumentParser(description="PLR0913/PLR0917/PLR1702 ruff taban kapisi")
    ayristirici.add_argument("--repo", type=Path, default=Path())
    ayristirici.add_argument("--yaz", action="store_true", help="tabani dusur (artis reddedilir)")
    args = ayristirici.parse_args(argv)
    yol = args.repo / TABAN
    sayim, eski = bulgular(args.repo), taban_oku(yol)
    fazla = {k: v for k, v in sayim.items() if v > eski.get(k, 0)}
    for anahtar, say in sorted(fazla.items()):
        sys.stderr.write(f"RUFF TABAN KIRMIZI: {anahtar}: {say} (taban {eski.get(anahtar, 0)})\n")
    if fazla:
        return 1
    if args.yaz:
        taban_yaz(yol, sayim)
    sys.stdout.write(f"ruff-taban: {sum(sayim.values())} bulgu tabani asmiyor\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
