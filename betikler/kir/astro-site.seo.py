#!/usr/bin/env python3
"""astro-site SEO, i18n ve yasal sayfa kapılarını bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  astro-site.seo.py liste <urun>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
  astro-site.seo.py uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: en/de'de eksik i18n anahtarı (tip kapısı), uzun title, noindex sayfanın sitemap'e girmesi,
satır içi script, canonical ve x-default silinmesi (dist SEO testi).
"""

from __future__ import annotations

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
seo-i18n-eksik-en|npm run tip|Property 'gonder' is missing
seo-i18n-eksik-de|npm run tip|Property 'balKovasi' is missing
seo-title-uzun|npm run build && npm run test|title çok uzun
seo-noindex-sitemapte|npm run build && npm run test|noindex sayfa sitemap'te
seo-satir-ici-script|npm run build && npm run test|satır içi script
seo-canonical-yok|npm run build && npm run test|canonical yok
seo-xdefault-yok|npm run build && npm run test|hreflang x-default yok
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


def title_uzun(urun: str) -> None:
    """sed '0,/re/s//yeni/': yalnız ilk eşleşen satırda, ilk eşleşme değişir."""
    yol = f"{urun}/src/i18n/tr.ts"
    eski = 'seoBaslik: "Ana sayfa",'
    yeni = 'seoBaslik: "Ana sayfa: bu başlık arama motorlarında kesilecek kadar uzun yazılmıştır ve kapıyı kırar",'
    satirlar_ = satirlar(oku(yol))
    for i, satir in enumerate(satirlar_):
        if eski in satir:
            satirlar_[i] = satir.replace(eski, yeni, 1)
            break
    yaz(yol, "".join(satirlar_))


SENARYOLAR: dict[str, Callable[[str], None]] = {
    "seo-i18n-eksik-en": lambda u: sed_d(f"{u}/src/i18n/en.ts", "    gonder: ", basta=True),
    "seo-i18n-eksik-de": lambda u: sed_d(f"{u}/src/i18n/de.ts", "    balKovasi: ", basta=True),
    "seo-title-uzun": title_uzun,
    "seo-noindex-sitemapte": lambda u: sed_s(
        f"{u}/src/lib/sitemap.ts",
        'NOINDEX_SAYFALAR: readonly string[] = ["impressum", "datenschutz"]',
        'NOINDEX_SAYFALAR: readonly string[] = ["impressum"]',
    ),
    "seo-satir-ici-script": lambda u: sed_s(
        f"{u}/src/layouts/Taban.astro",
        '<a class="atla" href="#icerik">',
        '<script is:inline>window.kir = 1;</script><a class="atla" href="#icerik">',
    ),
    "seo-canonical-yok": lambda u: sed_d(f"{u}/src/components/Seo.astro", 'rel="canonical"'),
    "seo-xdefault-yok": lambda u: sed_s(
        f"{u}/src/lib/seo.ts",
        'return [...liste, { hreflang: "x-default", href: sayfaUrl({ kok, dil: anaDil, yol }) }];',
        "return liste;",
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
    # Bozma gerçekten uygulandı mı? (sed sessizce eşleşmeyebilir.)
    try:
        yok = subprocess.run(["git", "-C", urun, "diff", "--quiet", "--", "."], capture_output=True).returncode == 0
    except OSError:
        yok = False
    if yok:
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
