"""Kapi uyumu (stdlib): esik, statik tip, surum, katman, varlik ve hedef kurallari korunuyor.

- gdlintrc: max-file-lines ve function-arguments-number .kapi-esikler.toml esiklerini asmaz
- project.godot: tipsiz bildirim hata (untyped_declaration=2), surum semver, Godot ana surumu
- export_presets.cfg: Windows file_version/product_version bos (bossa config/version kullanilir),
  Android, Windows, Linux ve web on ayari var (tek kod, dort hedef)
- src/mantik: ekran, girdi, platform ve tohumsuz rastgelelik yok (kural her hedefte ayni)
- varliklar.toml: her gorsel, ses, yazi tipi ve modelin kaynagi ile lisansi yazili
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

from . import godot as gd

LINT_ESIKLERI = {"max-file-lines": "dosya_satir", "function-arguments-number": "parametre"}
HEDEFLER = ("Android", "Windows Desktop", "Linux", "Web")
SAHNE = re.compile(
    r"^extends\s+(?:Node|Control|CanvasItem|CanvasLayer|Sprite|Area|Label|Button)", re.MULTILINE
)
PLATFORM = re.compile(
    r"\b(Input\w*|DisplayServer|RenderingServer|JavaScriptBridge|Engine|OS|Time)\."
    r"|\bget_(?:viewport|tree|window)\b"
)
# Genel uretec: nesnesiz randi() ve dizilerin shuffle()/pick_random()'u tohum almaz.
TOHUMSUZ = re.compile(
    r"(?<![.\w])(?:rand(?:i|f|fn|i_range|f_range)|randomize)\(|\.(?:shuffle|pick_random)\("
)
VARLIK = re.compile(r"\.(?:svg|png|jpe?g|webp|wav|ogg|mp3|ttf|otf|woff2?|glb|gltf)$", re.IGNORECASE)
URETILEN = frozenset((".godot", ".arac", ".venv", "addons", "build"))
TIP_AYARI = "gdscript/warnings/untyped_declaration=2"


def gdlintrc_denetle(kok: Path, esikler: dict[str, int]) -> list[str]:
    metin = (kok / "gdlintrc").read_text(encoding="utf-8")
    hatalar: list[str] = []
    for anahtar, esik_adi in LINT_ESIKLERI.items():
        m = re.search(rf"^{re.escape(anahtar)}: *(\d+)\s*$", metin, re.MULTILINE)
        if not m:
            hatalar.append(f"gdlintrc: {anahtar} yok")
        elif int(m.group(1)) > esikler[esik_adi]:
            hatalar.append(f"gdlintrc: {anahtar} {m.group(1)} > {esik_adi} {esikler[esik_adi]}")
    return hatalar


def proje_denetle(kok: Path) -> list[str]:
    metin = (kok / "project.godot").read_text(encoding="utf-8")
    hatalar: list[str] = []
    if not re.search(rf"^{re.escape(TIP_AYARI)}$", metin, re.MULTILINE):
        hatalar.append(f"project.godot: statik tip kapisi kapali ({TIP_AYARI} yok)")
    try:
        surum = gd.oyun_surumu(kok / "project.godot")
        if not gd.SEMVER_RE.match(surum):
            hatalar.append(f"project.godot: config/version semver degil: {surum}")
    except gd.GodotHatasi as e:
        hatalar.append(str(e))
    ana = gd.ana_surum(gd.GODOT_SURUM)
    if not re.search(
        rf'^config/features=PackedStringArray\("{re.escape(ana)}"', metin, re.MULTILINE
    ):
        hatalar.append(f"project.godot: config/features Godot {ana} degil (godot.py GODOT_SURUM)")
    return hatalar


def export_denetle(kok: Path) -> list[str]:
    metin = (kok / "export_presets.cfg").read_text(encoding="utf-8")
    return [
        f"export_presets.cfg: {m.group(1)} elle yazilmis ({m.group(2)}); kaynak project.godot"
        for m in re.finditer(
            r'^application/((?:file|product)_version)="([^"]+)"', metin, re.MULTILINE
        )
    ]


def hedef_denetle(kok: Path) -> list[str]:
    metin = (kok / "export_presets.cfg").read_text(encoding="utf-8")
    return [
        f"export_presets.cfg: {hedef} on ayari yok"
        for hedef in HEDEFLER
        if f'platform="{hedef}"' not in metin
    ]


def mantik_denetle(kok: Path) -> list[str]:
    dosyalar = sorted((kok / "src/mantik").rglob("*.gd"))
    hatalar = [] if dosyalar else ["src/mantik: kural dosyasi yok"]
    for dosya in dosyalar:
        kod = re.sub(r"#.*", "", dosya.read_text(encoding="utf-8"))
        if SAHNE.search(kod) or PLATFORM.search(kod):
            hatalar.append(f"src/mantik/{dosya.name}: ekrana, girdiye ya da platforma bagli")
        if TOHUMSUZ.search(kod):
            hatalar.append(f"src/mantik/{dosya.name}: tohumsuz rastgelelik")
    return hatalar


def varlik_denetle(kok: Path) -> list[str]:
    veri = tomllib.loads((kok / "varliklar.toml").read_text(encoding="utf-8")).get("varlik", [])
    kayitli = {v["yol"] for v in veri if v.get("kaynak") and v.get("lisans")}
    var = {
        y.relative_to(kok).as_posix()
        for y in kok.rglob("*")
        if VARLIK.search(y.name) and not URETILEN & set(y.relative_to(kok).parts)
    }
    return [f"varliklar.toml: {y} kaynagi ve lisansi yok" for y in sorted(var - kayitli)] + [
        f"varliklar.toml: {v['yol']} dosyasi yok" for v in veri if v["yol"] not in var
    ]


def denetle(kok: Path) -> list[str]:
    veri = tomllib.loads((kok / ".kapi-esikler.toml").read_text(encoding="utf-8"))
    hatalar = gdlintrc_denetle(kok, {k: int(v) for k, v in veri.items()})
    for denetim in (proje_denetle, export_denetle, hedef_denetle, mantik_denetle, varlik_denetle):
        hatalar += denetim(kok)
    return hatalar
