#!/usr/bin/env python3
"""astro-site ürününde kapıları bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  astro-site.py liste                    -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  astro-site.py uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: worker/core'a yasak import, worker<->src sınırı, aşırı karmaşık/uzun fonksiyon, çok
parametre, uzun dosya, kopya blok, 0 taranan modül (sinir), kapsama düşüşü, eşiğin 500 yapılması
(check_gates), yeni biome-ignore (taban), MIMARI.md ve site.config.json'da yer tutucu, wrangler'da
yer tutucu olmayan account_id, gerçek e-posta deseni (mimari_denetim). Özellik/modül kapıları
(SEO, i18n, CSP, honeypot...) ilgili pakette betik eklentisi ya da bu listeye satır olarak gelir.
"""

from __future__ import annotations

import json
import re
import sys
from collections.abc import Callable
from pathlib import Path

LISTE = """\
yasak-import-worker-core|npm run sinir|worker-core-saf
yasak-import-worker-src|npm run sinir|worker-sayfa-import-etmez
yasak-import-src-worker|npm run sinir|sayfa-worker-import-etmez
karmasiklik|npm run lint|noExcessiveCognitiveComplexity
uzun-fonksiyon|npm run lint|noExcessiveLinesPerFunction
ic-ice-blok|npm run lint|noExcessiveNestedBlocks
kopya-blok|npm run kopya|too many duplicates
cok-parametre|npm run lint|useMaxParams
uzun-dosya|npm run uzunluk|Dosya uzunluğu kapısı kırıldı
uzun-dosya-biome|npm run lint|noExcessiveLinesPerFile
sifir-modul|npm run sinir|taranan modül sayısı 0
esik-500|npm run kapi|KAPI UYUMU KIRMIZI
yeni-bastirma|npm run kapi|biome_ignore bastirma sayisi [0-9]+ > taban
mimari-yer-tutucu|python3 scripts/mimari_denetim.py|MIMARI\\.md yer tutucu içeriyor
yasal-yer-tutucu|python3 scripts/mimari_denetim.py|site\\.config\\.json yer tutucu içeriyor
wrangler-gercek-kimlik|python3 scripts/mimari_denetim.py|account_id yer tutucu değil
gercek-eposta|python3 scripts/mimari_denetim.py|gerçek e-posta deseni
kapsama-dusuk|npm run test|does not meet
"""

KOPYA = """export function kopyaBlok(girdi: string): string {
  const parcalar = girdi.split(",").map((p) => p.trim());
  const temiz = parcalar.filter((p) => p.length > 0);
  const buyuk = temiz.map((p) => p.toUpperCase());
  const sirali = [...buyuk].sort((a, b) => a.localeCompare(b));
  const birlesik = sirali.join(";");
  return `[${birlesik}] (${sirali.length} öğe, ${girdi.length} karakter)`;
}
"""

IC_ICE = """export function ic(a: number, b: number): number {
  let s = 0;
  if (a > 0) {
    if (b > 0) {
      if (a > b) {
        if (a > 5) {
          s += 1;
        }
      }
    }
  }
  return s;
}
"""


class OnKosulYok(Exception):
    """bash'teki `grep -q` ön koşulu: eşleşme yoksa set -e ile çıkış 1."""


def satirlar(metin: str) -> list[str]:
    return re.findall(r"[^\n]*\n|[^\n]+", metin)


def oku(yol: str) -> str:
    with open(yol, encoding="utf-8", errors="surrogateescape", newline="") as f:
        return f.read()


def yaz(yol: str, metin: str, mod: str = "w") -> None:
    with open(yol, mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def sed_1i(yol: str, satir: str) -> None:
    """sed -i '1i satir': boş dosyada GNU sed hiçbir şey eklemez."""
    metin = oku(yol)
    if metin:
        yaz(yol, satir + "\n" + metin)


def sed_satir_basi(yol: str, onek: str, yeni: str) -> None:
    """sed -i 's#^onek#yeni#': satır başı eşleşen her satırda (onek düz metin)."""
    yaz(yol, "".join(yeni + s[len(onek):] if s.startswith(onek) else s for s in satirlar(oku(yol))))


def metin_var(yol: str, parca: str) -> None:
    if parca not in oku(yol):
        raise OnKosulYok(yol)


def karmasik_fonksiyon() -> str:
    # Karmaşıklık tam 16 (eşik 15): 16 düz `if`, her biri +1.
    govde = "".join(f"  if (x === {i}) s += {i};\n" for i in range(1, 17))
    return f"export function karmasik(x: number): number {{\n  let s = 0;\n{govde}  return s;\n}}\n"


def uzun_fonksiyon() -> str:
    # Gövdesi tam 51 satır (Biome gövde satırlarını sayar; eşik 50): let + 49 toplama + return.
    govde = "".join(f"  x += {i};\n" for i in range(1, 50))
    return f"export function uzun(): number {{\n  let x = 0;\n{govde}  return x;\n}}\n"


def kapsanmayan_fonksiyon() -> str:
    govde = "".join(f"  if (x === {i}) return {i};\n" for i in range(1, 151))
    return f"export function kapsanmayan(x: number): number {{\n{govde}  return 0;\n}}\n"


def uzun_dosya() -> str:
    return "".join(f"export const sabit{i} = {i};\n" for i in range(1, 302))


def worker_src(urun: str) -> None:
    yaz(f"{urun}/src/kir.ts", "export const kirSayfa = 1;\n")
    sed_1i(f"{urun}/worker/index.ts", 'import "../src/kir";')


def kopya_blok(urun: str) -> None:
    yaz(f"{urun}/worker/core/kir.ts", KOPYA)
    yaz(f"{urun}/worker/core/kir-kopya.ts", KOPYA)


def esik_500(urun: str) -> None:
    # Eşik biome.json overrides'ında 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
    yol = f"{urun}/biome.json"
    ayar = json.loads(oku(yol))
    kural = {"level": "error", "options": {"maxLines": 500}}
    ayar.setdefault("overrides", []).append(
        {"includes": ["worker/**/*.ts"], "linter": {"rules": {"style": {"noExcessiveLinesPerFile": kural}}}}
    )
    yaz(yol, json.dumps(ayar, indent=2))


def yasal_yer_tutucu(urun: str) -> None:
    # yasal.sorumlu yer tutucuya döner (kullanıcı doldurmayı unutmuş gibi)
    yol = f"{urun}/site.config.json"
    ayar = json.loads(oku(yol))
    ayar["yasal"]["sorumlu"] = "‹Sorumlu kişi veya firma›"
    yaz(yol, json.dumps(ayar, ensure_ascii=False, indent=2))


def wrangler_gercek_kimlik(urun: str) -> None:
    # yer tutucu olmayan (gerçek görünümlü) hesap kimliği
    yol = f"{urun}/wrangler.jsonc"
    sed_satir_basi(yol, '  "name": ', '  "account_id": "0123456789abcdef0123456789abcdef",\n  "name": ')
    metin_var(yol, '"account_id": "0123')


def sifir_modul(urun: str) -> None:
    # taranan yol dışarıda bırakılır: depcruise hiçbir modül taramaz ve yine de "ihlal yok" der
    yol = f"{urun}/.dependency-cruiser.cjs"
    sed_satir_basi(yol, "  options: {", '  options: {\n    exclude: { path: "^(src|worker)" },')
    metin_var(yol, 'exclude: { path: "^(src|worker)" }')


def gercek_eposta(urun: str) -> None:
    # gerçek görünümlü e-posta (parçalı yazılır: bu betik kendisi desene takılmasın)
    yaz(f"{urun}/README.md", "\nİletişim: ahmet" + "@" + "firma.com\n", "a")


def kir_yaz(metin_uretici: Callable[[], str]) -> Callable[[str], None]:
    return lambda urun: yaz(f"{urun}/worker/core/kir.ts", metin_uretici())


SENARYOLAR: dict[str, Callable[[str], None]] = {
    "yasak-import-worker-core": lambda u: sed_1i(f"{u}/worker/core/yanit.ts", 'import "astro";'),
    "yasak-import-worker-src": worker_src,
    "yasak-import-src-worker": lambda u: yaz(f"{u}/src/kir.ts", 'import "../worker/core/yanit";\n'),
    "karmasiklik": kir_yaz(karmasik_fonksiyon),
    "uzun-fonksiyon": kir_yaz(uzun_fonksiyon),
    "ic-ice-blok": kir_yaz(lambda: IC_ICE),
    "kopya-blok": kopya_blok,
    "cok-parametre": kir_yaz(
        lambda: "export function cok(a: number, b: number, c: number, d: number, e: number): number {\n"
        "  return a + b + c + d + e;\n}\n"
    ),
    "uzun-dosya": kir_yaz(uzun_dosya),
    "uzun-dosya-biome": kir_yaz(uzun_dosya),
    "esik-500": esik_500,
    "yeni-bastirma": kir_yaz(
        lambda: "// biome-ignore lint/style/noNonNullAssertion: kir senaryosu\nexport const kirBastirma = 1;\n"
    ),
    "mimari-yer-tutucu": lambda u: yaz(f"{u}/docs/MIMARI.md", "\n{{ x }}\n", "a"),
    "yasal-yer-tutucu": yasal_yer_tutucu,
    "wrangler-gercek-kimlik": wrangler_gercek_kimlik,
    "gercek-eposta": gercek_eposta,
    "sifir-modul": sifir_modul,
    "kapsama-dusuk": lambda u: yaz(f"{u}/worker/core/yanit.ts", "\n" + kapsanmayan_fonksiyon(), "a"),
}


def uygula(ad: str, urun: str) -> int:
    cekirdek = f"{urun}/worker/core/yanit.ts"
    if not Path(cekirdek).is_file():
        sys.stderr.write(f"yanit.ts yok: {cekirdek}\n")
        return 1
    islev = SENARYOLAR.get(ad)
    if islev is None:
        sys.stderr.write(f"bilinmeyen kapı: {ad}\n")
        return 2
    try:
        islev(urun)
    except (OSError, OnKosulYok) as hata:
        sys.stderr.write(f"{hata}\n")
        return 1
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        return uygula(argv[1], argv[2])
    sys.stderr.write("kullanım: astro-site.py liste | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
