#!/usr/bin/env python3
"""astro-site modül kapılarını (blog, waitlist) bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  astro-site.moduller.py liste <urun>        -> seçili modüllerin ad|komut|regex satırları; modül yoksa boş
  astro-site.moduller.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: blog RSS sıralaması ve içerik şeması; waitlist Turnstile, çift onay, silme, süreli temizlik ve
D1 AB jurisdiction'ı. (alt-alan yalnız wrangler route'udur; kapı gerektiren kod yok.)
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
blog-rss-siralama|npm run test|öğeler yeniden eskiye sıralanır
blog-baslik-uzun|npm run build|does not match collection schema
bekleme-turnstile|npm run test|Turnstile: geçersiz, belirteçsiz, ulaşılamaz
bekleme-cift-onay|npm run test|yeni kayıt onay bekler
bekleme-silme|npm run test|çıkış bağlantısı kaydı
bekleme-temizlik-suresi|npm run test|sınırı şimdi - ONAY_SURESI_MS olarak verir
bekleme-jurisdiction|npm run test|veritabanı AB jurisdiction'ında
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


def secili(urun: str, modul: str) -> bool:
    yol = Path(urun) / ".copier-answers.yml"
    if not yol.is_file():
        return False
    bayrak = False
    bulundu = False
    kalip = re.compile(f"^ *- {modul}$")
    for satir in oku(str(yol)).split("\n"):
        if satir.startswith("moduller:"):
            bayrak = True
            continue
        if re.match(r"[A-Za-z_]", satir):
            bayrak = False
        if bayrak and kalip.search(satir):
            bulundu = True
    return bulundu


def liste(urun: str) -> str:
    cikti = ""
    if secili(urun, "blog"):
        cikti += BLOG
    if secili(urun, "waitlist"):
        cikti += WAITLIST
    return cikti

BLOG = "\n".join(LISTE.split("\n")[:2]) + "\n"
WAITLIST = "\n".join(LISTE.split("\n")[2:-1]) + "\n"

def baslik_uzun(urun: str) -> None:
    yol = f"{urun}/src/content/blog/tr/ilk-yazi.md"
    yeni = "baslik: Bu başlık içerik şemasının izin verdiği en büyük uzunluğu rahatça aşıyor"
    yaz(yol, "".join(re.sub(r"^baslik: .*", lambda _: yeni, s, count=1) for s in satirlar(oku(yol))))


SENARYOLAR: dict[str, Callable[[str], None]] = {
    "blog-rss-siralama": lambda u: sed_s(
        f"{u}/src/lib/rss.ts", "b.tarih.getTime() - a.tarih.getTime()", "a.tarih.getTime() - b.tarih.getTime()"
    ),
    "blog-baslik-uzun": baslik_uzun,
    "bekleme-turnstile": lambda u: sed_d(f"{u}/worker/bekleme/core.ts", 'if (!gecerli) return "dogrulama-hatasi";'),
    "bekleme-cift-onay": lambda u: sed_s(f"{u}/worker/bekleme/core.ts", 'durum: "onay-bekliyor",', 'durum: "onayli",'),
    "bekleme-silme": lambda u: sed_s(
        f"{u}/worker/bekleme/core.ts", "await depo.sil(belirtec)", "await depo.onayla(belirtec)"
    ),
    "bekleme-temizlik-suresi": lambda u: sed_s(f"{u}/worker/bekleme/temizlik.ts", "simdi - ONAY_SURESI_MS", "simdi"),
    "bekleme-jurisdiction": lambda u: sed_d(f"{u}/wrangler.jsonc", '"jurisdiction": "eu",'),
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
