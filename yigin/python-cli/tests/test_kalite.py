"""Dosya uzunlugu kapisi (<= 300 satir); ruff bunu denetleyemedigi icin burada."""

from pathlib import Path

MAX_LINES = 300
SRC = Path(__file__).resolve().parent.parent / "src"


def test_source_files_stay_under_limit() -> None:
    too_long = {
        str(path.relative_to(SRC)): count
        for path in SRC.rglob("*.py")
        if (count := len(path.read_text(encoding="utf-8").splitlines())) > MAX_LINES
    }
    assert too_long == {}
