from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Sequence

from .defter import dogrula
from .koken import koken, markdown
from .kontrol import eksik_adimlar


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="iz")
    ap.add_argument("--kok", default=".iz")
    sp = ap.add_subparsers(dest="komut", required=True)
    k = sp.add_parser("koken")
    k.add_argument("dosya")
    k.add_argument("--bicim", choices=["json", "md"], default="json")
    c = sp.add_parser("kontrol")
    c.add_argument("--kosu", required=True)
    c.add_argument("--gerekli", required=True)
    d = sp.add_parser("defter-dogrula")
    d.add_argument("yol", nargs="?", default="iz/defter.jsonl")
    a = ap.parse_args(argv)
    if a.komut == "koken":
        try:
            agac = koken(a.dosya, a.kok)
        except FileNotFoundError:
            print(f"dosya yok: {a.dosya}", file=sys.stderr)
            return 2
        print(json.dumps(agac, ensure_ascii=False, indent=2) if a.bicim == "json" else markdown(agac), end="")
        return 0
    if a.komut == "kontrol":
        eksik = eksik_adimlar(a.kok, a.kosu, [x for x in a.gerekli.split(",") if x])
        if eksik:
            print("eksik adım: " + ", ".join(eksik), file=sys.stderr)
            return 1
        print("tamam")
        return 0
    hatalar = dogrula(a.yol)
    for h in hatalar:
        print(h, file=sys.stderr)
    return 1 if hatalar else 0


if __name__ == "__main__":
    sys.exit(main())
