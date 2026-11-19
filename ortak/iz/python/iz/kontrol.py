from __future__ import annotations

import json
from pathlib import Path

from .adim import kosu_dogrula


def eksik_adimlar(kok: str | Path, kosu: str, gerekli: list[str]) -> list[str]:
    p = Path(kok) / "kosular" / f"{kosu_dogrula(kosu)}.jsonl"
    tamam = set[str]()
    if p.exists():
        for s in p.read_text(encoding="utf-8").splitlines():
            if s.strip():
                k = json.loads(s)
                if k["sonuc"] == "tamam":
                    tamam.add(k["ad"])
    return [g for g in gerekli if g not in tamam]
