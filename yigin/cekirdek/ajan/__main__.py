"""Komut satiri: `python -m ajan kanca|ara|isaretle|bayat` (giris: `betikler/gorev.py ajan ...`)."""

import json
import sys
from collections.abc import Sequence

from ajan import indeks, kanca, kayit

KULLANIM = "kullanim: ajan kanca | ara <metin> | isaretle <aXXXX/bN> <durum> | bayat\n"


def _kanca() -> int:
    try:
        girdi = json.loads(sys.stdin.read())
        if not isinstance(girdi, dict):
            msg = "kanca girdisi nesne degil"
            raise TypeError(msg)
        kanca.kayda_cevir(girdi)
    except (ValueError, TypeError, OSError) as hata:
        sys.stderr.write(f"ajan kanca: kayit yazilmadi: {hata}\n")
    return 0  # kanca ajani asla engellemez


def _ara(metin: str) -> int:
    for kimlik, skor, durum in indeks.ara(metin):
        sys.stdout.write(f"{kimlik}\t{skor:.4f}\t{durum}\n")
    return 0


def main(argv: Sequence[str] | None = None) -> int:
    a = list(sys.argv[1:] if argv is None else argv)
    try:
        if a[:1] == ["kanca"] and len(a) == 1:
            return _kanca()
        if a[:1] == ["ara"] and len(a) >= 2:
            return _ara(" ".join(a[1:]))
        if a[:1] == ["isaretle"] and len(a) == 3:
            k = kayit.isaretle(a[1], a[2])
            sys.stdout.write(f"{k['kosu']}/{k['bulgu']}\t{k['durum']}\n")
            return 0
        if a == ["bayat"]:
            bayatlar = kayit.bayat_isaretle()
            sys.stdout.write("".join(f"{b}\tbayat\n" for b in bayatlar))
            return 0
    except kayit.KayitError as hata:
        sys.stderr.write(f"HATA: {hata}\n")
        return 1
    sys.stderr.write(KULLANIM)
    return 2


if __name__ == "__main__":
    sys.exit(main())
