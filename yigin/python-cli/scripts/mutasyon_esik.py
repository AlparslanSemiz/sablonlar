"""Mutasyon esigi: `mutmut export-cicd-stats` ciktisindan puani hesaplar, esigin altinda kirilir.

Puan = (killed + timeout) / (total - skipped) * 100 (mutmut'un kendi rozet formuluyle ayni).
Hic mutant yoksa (total - skipped <= 0) puan hesaplanamaz ve kapi kirilir (sessiz yesil yok).
Kullanim: python scripts/mutasyon_esik.py --esik 60   (once `mutmut run` calismis olmali)
"""

import argparse
import json
import shutil
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import cast

STATS_PATH = Path("mutants/mutmut-cicd-stats.json")


def score(stats: dict[str, int]) -> float | None:
    """Mutasyon puani (0-100); denetlenen mutant yoksa None."""
    tested = stats.get("total", 0) - stats.get("skipped", 0)
    if tested <= 0:
        return None
    return (stats.get("killed", 0) + stats.get("timeout", 0)) / tested * 100


def evaluate(stats: dict[str, int], threshold: float) -> str | None:
    """Kirilma nedenini dondurur; None = yesil."""
    value = score(stats)
    if value is None:
        return "denetlenen mutant yok (total - skipped = 0): kapi hicbir seyi olcmuyor"
    if value < threshold:
        return f"mutasyon puani %{value:.1f}, esik %{threshold:g}"
    return None


def load_stats(path: Path) -> dict[str, int]:
    """JSON dosyasini okur; bozuk ya da beklenmeyen bicimde ValueError firlatir."""
    try:
        data: object = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"{path} okunamadi: {error}") from error
    if not isinstance(data, dict):
        raise ValueError(f"{path} beklenen bicimde degil (anahtar: sayi)")
    items = cast("dict[str, object]", data)
    stats = {key: value for key, value in items.items() if isinstance(value, int)}
    if len(stats) != len(items):
        raise ValueError(f"{path} beklenen bicimde degil (anahtar: sayi)")
    return stats


def export_stats() -> None:
    """Eski sayilari silip mutmut'tan guncel istatistigi ister."""
    executable = shutil.which("mutmut")
    if executable is None:
        raise ValueError("mutmut bulunamadi (uv run --group mutation)")
    STATS_PATH.unlink(missing_ok=True)
    subprocess.run([executable, "export-cicd-stats"], check=True)  # noqa: S603 - sabit arac


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Mutasyon puani esik kapisi")
    parser.add_argument("--esik", type=float, required=True, help="en dusuk puan (yuzde)")
    parser.add_argument(
        "--girdi", type=Path, default=None, help="hazir istatistik (mutmut'u atlar)"
    )
    args = parser.parse_args(argv)
    try:
        if args.girdi is None:
            export_stats()
        stats = load_stats(args.girdi or STATS_PATH)
    except (ValueError, subprocess.CalledProcessError) as error:
        sys.stderr.write(f"MUTASYON KAPISI KIRMIZI: {error}\n")
        return 1
    problem = evaluate(stats, args.esik)
    if problem is not None:
        sys.stderr.write(f"MUTASYON KAPISI KIRMIZI: {problem}\n")
        return 1
    sys.stdout.write(f"mutasyon puani %{score(stats):.1f} >= esik %{args.esik:g}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
