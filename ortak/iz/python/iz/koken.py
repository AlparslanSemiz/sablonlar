"""Köken kartı: dosyanın sha256'sından üreten adım ve girdileri geriye doğru."""
from __future__ import annotations

import json
from pathlib import Path

from .adim import dosya_sha256


def kayitlar(kok) -> list[dict]:
    out = []
    for p in sorted((Path(kok) / "kosular").glob("*.jsonl")):
        out += [json.loads(s) for s in p.read_text(encoding="utf-8").splitlines() if s.strip()]
    return out


def agac(sha, yol, tum: list[dict], gorulen: frozenset = frozenset()) -> dict:
    dugum = {"sha256": sha, "dosya": yol, "uretici": None}
    if sha is None or sha in gorulen:
        return dugum
    uretenler = [k for k in tum if any(c["sha256"] == sha for c in k["cikti"])]
    if uretenler:
        k = max(uretenler, key=lambda x: x["bitis"])
        dugum["uretici"] = {
            "ad": k["ad"], "kosu": k["kosu"], "adim": k["adim"], "bitis": k["bitis"],
            "sonuc": k["sonuc"], "arac_surumu": k["arac_surumu"],
            "girdiler": [agac(g["sha256"], g["yol"], tum, gorulen | {sha}) for g in k["girdi"]],
        }
    return dugum


def koken(dosya, kok=".iz") -> dict:
    sha = dosya_sha256(dosya)
    if sha is None:
        raise FileNotFoundError(dosya)
    return agac(sha, str(dosya), kayitlar(kok))


def markdown(d: dict, girinti: int = 0) -> str:
    pad = "  " * girinti
    satir = f"{pad}- `{d['dosya'] or '?'}` sha256 `{(d['sha256'] or 'yok')[:12]}`"
    u = d["uretici"]
    if not u:
        return satir + " (üretici kayıtlı değil)\n"
    satir += f" <- adım **{u['ad']}** (koşu {u['kosu']}, {u['sonuc']}, araç {u['arac_surumu'] or '-'})\n"
    return satir + "".join(markdown(g, girinti + 1) for g in u["girdiler"])
