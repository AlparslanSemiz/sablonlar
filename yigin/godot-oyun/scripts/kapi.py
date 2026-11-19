"""Kapi uyumu (stdlib): yapilandirmalar esiklerden gevsetilmemis, statik tip ve surum tek kaynagi korunuyor.

- gdlintrc: max-file-lines <= dosya_satir, function-arguments-number <= parametre (.kapi-esikler.toml)
- project.godot: tipsiz bildirim hata (untyped_declaration=2), surum semver, ozellik Godot ana surumu
- export_presets.cfg: Windows file_version/product_version bos (bossa config/version kullanilir)
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

from scripts import godot as gd

LINT_ESIKLERI = {"max-file-lines": "dosya_satir", "function-arguments-number": "parametre"}
TIP_AYARI = "gdscript/warnings/untyped_declaration=2"


def gdlintrc_denetle(kok: Path, esikler: dict[str, int]) -> list[str]:
    metin = (kok / "gdlintrc").read_text(encoding="utf-8")
    hatalar: list[str] = []
    for anahtar, esik_adi in LINT_ESIKLERI.items():
        m = re.search(rf"^{re.escape(anahtar)}: *(\d+)\s*$", metin, re.M)
        if not m:
            hatalar.append(f"gdlintrc: {anahtar} yok")
        elif int(m.group(1)) > esikler[esik_adi]:
            hatalar.append(f"gdlintrc: {anahtar} {m.group(1)} > {esik_adi} {esikler[esik_adi]}")
    return hatalar


def proje_denetle(kok: Path) -> list[str]:
    metin = (kok / "project.godot").read_text(encoding="utf-8")
    hatalar: list[str] = []
    if not re.search(rf"^{re.escape(TIP_AYARI)}$", metin, re.M):
        hatalar.append(f"project.godot: statik tip kapisi kapali ({TIP_AYARI} yok)")
    try:
        surum = gd.oyun_surumu(kok / "project.godot")
        if not gd.SEMVER_RE.match(surum):
            hatalar.append(f"project.godot: config/version semver degil: {surum}")
    except gd.GodotHatasi as e:
        hatalar.append(str(e))
    ana = gd.ana_surum(gd.GODOT_SURUM)
    if not re.search(rf'^config/features=PackedStringArray\("{re.escape(ana)}"', metin, re.M):
        hatalar.append(f"project.godot: config/features Godot {ana} degil (scripts/godot.py GODOT_SURUM)")
    return hatalar


def export_denetle(kok: Path) -> list[str]:
    metin = (kok / "export_presets.cfg").read_text(encoding="utf-8")
    return [
        f"export_presets.cfg: {m.group(1)} elle yazilmis ({m.group(2)}); surum yalniz project.godot'ta"
        for m in re.finditer(r'^application/((?:file|product)_version)="([^"]+)"', metin, re.M)
    ]


def denetle(kok: Path) -> list[str]:
    esikler = {k: int(v) for k, v in tomllib.loads((kok / ".kapi-esikler.toml").read_text(encoding="utf-8")).items()}
    return gdlintrc_denetle(kok, esikler) + proje_denetle(kok) + export_denetle(kok)
