#!/usr/bin/env python3
"""hono-workers zamanli profilinin kapılarını bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

Senaryolar: idempotency kontrolünün kaldırılması (test kırmızı), core'dan platform import'u (sinir),
wrangler cron'unun ISLER ile ayrışması (test kırmızı), Telegram sır doğrulamasının kaldırılması (test).

  hono-workers.zamanli.py liste <urun>        -> profil seçili değilse boş; seçiliyse ad|komut|regex satırları
  hono-workers.zamanli.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

from __future__ import annotations

import re
import sys
from collections.abc import Callable
from pathlib import Path

PROFIL = "zamanli"

LISTE = r"""zamanli-idempotency|npm run test|aynı cron \+ planlı an ikinci kez gelirse bildirim tekrar gönderilmez
zamanli-core-platform|npm run sinir|cekirdek-platform-import-etmez
zamanli-cron-surukleme|npm run test|production cron'ları ISLER ile birebir aynı
zamanli-webhook-sir|npm run test|FAIL .*sır başlığı yok ya da yanlış: 401
"""


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", newline="") as f:
        return f.read()


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", newline="") as f:
        f.write(metin)


def sed_degistir(yol: Path, eski: str, yeni: str) -> None:
    """`grep -q eski` ardından `sed -i s/eski/yeni/`: her satırda ilk eşleşme değişir; yoksa exit 1."""
    metin = oku(yol)
    if eski not in metin:
        raise SystemExit(1)
    yaz(yol, "".join(s.replace(eski, yeni, 1) for s in metin.splitlines(keepends=True)))


def sed_basa(yol: Path, satir: str) -> None:
    """`sed -i '1i satir'`: boş dosyada GNU sed hiçbir şey yapmaz."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def secili(urun: Path) -> bool:
    """awk: `profiller:` bloğunda `^ *- PROFIL$` satırı var mı (akış biçimi eşleşmez)."""
    cevap = urun / ".copier-answers.yml"
    if not cevap.is_file():
        return False
    blok = False
    bulundu = False
    for satir in oku(cevap).split("\n"):
        if satir.startswith("profiller:"):
            blok = True
            continue
        if re.match(r"[A-Za-z_]", satir):
            blok = False
        if blok and re.fullmatch(r" *- " + re.escape(PROFIL), satir):
            bulundu = True
    return bulundu


def dizin_bul(urun: Path) -> Path:
    dizin = urun / "src/features/zamanli"
    if not dizin.is_dir():
        sys.stderr.write(f"zamanli dizini yok: {dizin}\n")
        raise SystemExit(1)
    return dizin


def idempotency(urun: Path, dizin: Path) -> None:
    # Talep sonucu yok sayılır: yinelenen tetik de bildirim gönderir.
    sed_degistir(dizin / "use-cases.ts", 'if (!alindi) return ok("atlandi");', "void alindi;")


def core_platform(urun: Path, dizin: Path) -> None:
    sed_basa(dizin / "core.ts", 'import "../../platform/logger";')


def cron_surukleme(urun: Path, dizin: Path) -> None:
    # wrangler'daki production cron'u koddaki ISLER'den ayrışır.
    sed_degistir(urun / "wrangler.jsonc", '"crons": ["0 6 * * *"]', '"crons": ["0 7 * * *"]')


def webhook_sir(urun: Path, dizin: Path) -> None:
    # Sır karşılaştırması her zaman geçer: yanlış/eksik başlık da kabul edilir.
    sed_degistir(dizin / "routes.ts", "if (!sirEsit(", "if (false && !sirEsit(")


SENARYOLAR: dict[str, Callable[[Path, Path], None]] = {
    "zamanli-idempotency": idempotency,
    "zamanli-core-platform": core_platform,
    "zamanli-cron-surukleme": cron_surukleme,
    "zamanli-webhook-sir": webhook_sir,
}


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        if secili(Path(argv[1])):
            sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        urun = Path(argv[2])
        dizin = dizin_bul(urun)
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen kapı: {argv[1]}\n")
            return 2
        islev(urun, dizin)
        return 0
    sys.stderr.write("kullanım: hono-workers.zamanli.py liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
