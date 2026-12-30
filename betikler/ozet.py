#!/usr/bin/env python3
"""godot-oyun: ürünün elle değiştirmeyeceği dosyaların özet listesini yazar (stdlib).

  python3 betikler/ozet.py        -> yigin/godot-oyun/.sablon-ozet.toml.jinja'yı yeniler
  python3 betikler/ozet.py --bak  -> liste bayatsa kırmızı (kök testte: ortak/betikler/test_ozet.py)

Düz dosyanın özeti burada hesaplanır. `.jinja` dosyasının içi ürünün cevaplarına bağlıdır; onun özetini
copier üretimde, aynı metinden hesaplar. Üründe `sapma.py` karşılaştırır.
"""

from __future__ import annotations

import hashlib
import subprocess
import sys
from fnmatch import fnmatch
from pathlib import Path

KOK = Path(__file__).resolve().parents[1]
YIGIN = "yigin/godot-oyun"
HEDEF = f"{YIGIN}/.sablon-ozet.toml.jinja"
ARAC = "{{ arac_dizin }}"

# Oyunun değiştirmediği yerler (`*` alt klasörlere de uyar).
SAHIPLI = (
    *("src/kabuk/*", "src/his/*", "src/parcalar/*", "addons/*", f"{ARAC}/*", "iz/*.py*"),
    *("tests/denetim/*", "tests/py/*", "tests/robot/*", "tests/unit/sahne/*"),
    *("tests/unit/mantik/denetim/*", "tests/unit/mantik/his/*", "tests/unit/mantik/kabuk/*"),
    *("src/mantik/es_zar.gd", "tests/unit/mantik/web/*", "tests/veri/web_izi_uret.mjs"),
    *("src/mantik/arama.gd", "src/mantik/mac.gd", "tests/unit/mantik/rakip/*"),
    *(".gitleaks.toml", ".gutconfig.json", ".kapi-esikler.toml*", "gdformatrc", "gdlintrc*"),
)
# Ürün README'si "Örneği kendi oyununla değiştir": sahipli klasördeki bu dosyalar oyunundur.
OYUNUN = (
    *("tests/robot/altin_iz.txt.xz", "tests/robot/goruntu.gd", "tests/robot/hiz.gd", "tests/robot/kareler.gd"),
    *("tests/robot/magaza_anlari.gd*", "tests/robot/parmak.gd", "tests/robot/robot.gd*", "tests/robot/strateji.gd*"),
    *("tests/unit/sahne/test_ana.gd*", "tests/unit/sahne/test_kabuk_ekranlari.gd", "tests/unit/sahne/test_ogretme.gd"),
    *("tests/unit/sahne/test_magaza_yazisi.gd", "tests/unit/sahne/test_tepki.gd"),
    *("tests/unit/sahne/test_yarim_tur.gd", "tests/unit/sahne/test_yerlesim.gd"),
    "tests/unit/mantik/web/ornek_cekirdek.gd",
)
MOTORUN = ("*.uid", "*.import")  # Godot kendi yazar

# copier.yml `_exclude` ile aynı koşullar: üretilmeyen dosyanın özeti de yazılmaz.
KOSULLAR = {
    "yer == 'lonca'": (f"{ARAC}/__main__.py",),
    "yer != 'lonca'": ("iz/*",),
    "web_eslik": ("src/mantik/es_zar.gd", "tests/unit/mantik/web/*", "tests/veri/*"),
    "rakip": (
        *("src/mantik/arama.gd", "src/mantik/mac.gd", "src/his/rakip_isci.gd"),
        *("tests/unit/mantik/rakip/*", "tests/unit/sahne/test_rakip_isci.gd"),
    ),
    "kip_secimi": ("src/his/kip_secici.gd", "tests/unit/sahne/test_kip_secici.gd"),
}
BAS = """\
{#- Elle yazılmaz: `python3 betikler/ozet.py` -#}
# Şablonun sahibi olduğu dosyaların sha256 özeti. Elle değiştirilmez, `copier update` yeniler.
# Tutmazsa `kapi` kırmızıdır: düzeltme şablonda yapılır; bilerek ayrılan dosya oyun.toml [sapma]'ya yazılır.
[dosya]
"""


def uyar(yol: str, desenler: tuple[str, ...]) -> bool:
    return any(fnmatch(yol, d) for d in desenler)


def sahipli_dosyalar(kok: Path = KOK) -> list[str]:
    """Yığın dizinine göre yollar; commit edilmemiş yeni dosyalar dahil."""
    komut = ["git", "-C", str(kok), "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", YIGIN]
    cikti = subprocess.run(komut, capture_output=True, encoding="utf-8", check=True).stdout
    yollar = {y.removeprefix(f"{YIGIN}/") for y in cikti.split("\0") if y and (kok / y).is_file()}
    return sorted(y for y in yollar if uyar(y, SAHIPLI) and not uyar(y, (*OYUNUN, *MOTORUN)))


def satir(yol: str, kok: Path = KOK) -> str:
    if yol.endswith(".jinja"):
        ozet = f"{{% set metin %}}{{% include '{YIGIN}/{yol}' %}}{{% endset %}}{{{{ metin | hash('sha256') }}}}"
    else:
        ozet = hashlib.sha256((kok / YIGIN / yol).read_bytes().replace(b"\r\n", b"\n")).hexdigest()
    sonuc = f'"{yol.removesuffix(".jinja")}" = "{ozet}"\n'
    kosul = next((k for k, desenler in KOSULLAR.items() if yol in desenler or uyar(yol, desenler)), "")
    return f"{{% if {kosul} %}}{sonuc}{{% endif %}}" if kosul else sonuc


def liste(kok: Path = KOK) -> str:
    return BAS + "".join(satir(y, kok) for y in sahipli_dosyalar(kok))


def main(argv: list[str]) -> int:
    hedef, yeni = KOK / HEDEF, liste()
    if hedef.is_file() and hedef.read_text(encoding="utf-8") == yeni:
        print(f"ozet: {len(sahipli_dosyalar())} dosya, güncel")
        return 0
    if "--bak" in argv:
        sys.stderr.write(f"HATA: {HEDEF} bayat: `python3 betikler/ozet.py` koş\n")
        return 1
    hedef.write_text(yeni, encoding="utf-8", newline="\n")
    print(f"yazıldı: {HEDEF}")
    return 0


if __name__ == "__main__":
    for akis in (sys.stdout, sys.stderr):
        akis.reconfigure(encoding="utf-8")  # type: ignore[union-attr]  # Windows konsolu cp1254
    sys.exit(main(sys.argv[1:]))
