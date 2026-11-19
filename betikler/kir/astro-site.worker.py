#!/usr/bin/env python3
"""astro-site Worker kapılarını (güvenlik başlıkları/CSP ve iletişim ucu) bilerek kırar (gorev.py dene çağırır).

  astro-site.worker.py liste <urun>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
  astro-site.worker.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: CSP frame-ancestors silinmesi, CSP'ye unsafe-inline eklenmesi, Set-Cookie'nin atılmaması,
honeypot, hız sınırı ve Turnstile denetiminin kaldırılması (hepsi test kırmızısı).
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
worker-csp-frame-ancestors|npm run test|frame-ancestors 'none'
worker-csp-unsafe-inline|npm run test|satır içi script/stil ve eval yok
worker-set-cookie-atilmiyor|npm run test|Set-Cookie başlığı atılır
worker-honeypot-kaldir|npm run test|honeypot doluysa bot sayılır
worker-hiz-siniri-kaldir|npm run test|hız sınırı aşıldıysa
worker-turnstile-kaldir|npm run test|Turnstile geçersizse e-posta gönderilmez
"""


def satirlar(metin: str) -> list[str]:
    return re.findall(r"[^\n]*\n|[^\n]+", metin)


def oku(yol: str) -> str:
    with open(yol, encoding="utf-8", errors="surrogateescape", newline="") as f:
        return f.read()


def yaz(yol: str, metin: str, mod: str = "w") -> None:
    with open(yol, mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def sed_s(yol: str, eski: str, yeni: str) -> None:
    """sed -i 's/eski/yeni/': her satırda ilk eşleşme (eski düz metindir)."""
    desen = re.compile(re.escape(eski))
    yaz(yol, "".join(desen.sub(lambda _: yeni, s, count=1) for s in satirlar(oku(yol))))


def sed_d(yol: str, eski: str, basta: bool = False) -> None:
    """sed -i '/eski/d': eşleşen satırları siler (eski düz metindir; basta: satır başında)."""
    kalip = ("^" if basta else "") + re.escape(eski)
    yaz(yol, "".join(s for s in satirlar(oku(yol)) if not re.search(kalip, s)))


def sed_1i(yol: str, satir: str) -> None:
    """sed -i '1i satir': boş dosyada GNU sed hiçbir şey eklemez."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def degisti_mi(urun: str) -> bool:
    try:
        cikti = subprocess.run(["git", "-C", urun, "status", "--porcelain"], capture_output=True, check=False)
    except OSError:
        return False
    return cikti.stdout.strip(b"\n") != b""


def secili(urun: str) -> bool:
    yol = Path(urun) / ".copier-answers.yml"
    if not yol.is_file():
        return False
    return "yigin: astro-site" in oku(str(yol)).split("\n")


def liste(urun: str) -> str:
    return LISTE if secili(urun) else ""


GUVENLIK = "worker/guvenlik.ts"
CEKIRDEK = "worker/core/iletisim.ts"

SENARYOLAR: dict[str, Callable[[str], None]] = {
    "worker-csp-frame-ancestors": lambda u: sed_d(f"{u}/{GUVENLIK}", "\"frame-ancestors 'none'\","),
    "worker-csp-unsafe-inline": lambda u: sed_s(
        f"{u}/{GUVENLIK}", "`script-src 'self' ", "`script-src 'unsafe-inline' 'self' "
    ),
    "worker-set-cookie-atilmiyor": lambda u: sed_d(f"{u}/{GUVENLIK}", 'headers.delete("set-cookie")'),
    "worker-honeypot-kaldir": lambda u: sed_d(f"{u}/{CEKIRDEK}", 'return { tur: "honeypot", dil };'),
    "worker-hiz-siniri-kaldir": lambda u: sed_d(f"{u}/{CEKIRDEK}", 'return { durum: "cok-fazla" };'),
    "worker-turnstile-kaldir": lambda u: sed_d(
        f"{u}/{CEKIRDEK}", 'if (!gecerli) return { durum: "dogrulama-hatasi" };'
    ),
}


def uygula(ad: str, urun: str) -> int:
    islev = SENARYOLAR.get(ad)
    if islev is None:
        sys.stderr.write(f"bilinmeyen senaryo: {ad}\n")
        return 1
    try:
        islev(urun)
    except OSError as hata:
        sys.stderr.write(f"{hata}\n")
        return 1
    if not degisti_mi(urun):
        sys.stderr.write(f"bozma uygulanmadı: {ad}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    komut = argv[0] if argv else ""
    if komut == "liste":
        urun = argv[1] if len(argv) > 1 else ""
        if not urun:
            sys.stderr.write("kullanım: liste <urun>\n")
            return 1
        sys.stdout.write(liste(urun))
        return 0
    if komut == "uygula":
        if len(argv) < 2 or not argv[1]:
            sys.stderr.write("ad\n")
            return 1
        if len(argv) < 3 or not argv[2]:
            sys.stderr.write("urun\n")
            return 1
        return uygula(argv[1], argv[2])
    sys.stderr.write(f"kullanım: {sys.argv[0]} liste <urun> | uygula <ad> <urun>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
