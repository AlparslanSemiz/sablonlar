#!/usr/bin/env python3
"""hono-workers ürününde kapıları bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  hono-workers.py liste                    -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  hono-workers.py uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: core'a yasak import (sinir), aşırı karmaşık/uzun fonksiyon ve çok parametre (biome),
uzun dosya, 0 taranan modül (sinir), kapsama düşüşü, eşiğin 500 yapılması (biome.json; check_gates),
yeni biome-ignore (check_gates tabanı), MIMARI.md'de {{ (mimari_denetim).
"""

from __future__ import annotations

import json
import sys
from collections.abc import Callable
from pathlib import Path

CORE = "src/features/links/core.ts"
KIR = "src/shared/kir.ts"

LISTE = r"""yasak-import-core-hono|npm run sinir|cekirdek-hono-import-etmez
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
mimari-yer-tutucu|python3 scripts/mimari_denetim.py|MIMARI\.md yer tutucu içeriyor
kapsama-dusuk|npm run test|does not meet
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

# Aynı 8 satırlık blok iki dosyada (jscpd: en az 6 satır ve 60 token).
KOPYA = """export function kopyaBlok(girdi: string): string {
  const parcalar = girdi.split(",").map((p) => p.trim());
  const temiz = parcalar.filter((p) => p.length > 0);
  const buyuk = temiz.map((p) => p.toUpperCase());
  const sirali = [...buyuk].sort((a, b) => a.localeCompare(b));
  const birlesik = sirali.join(";");
  return `[${birlesik}] (${sirali.length} öğe, ${girdi.length} karakter)`;
}
"""


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", newline="") as f:
        return f.read()


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", newline="") as f:
        f.write(metin)


def karmasik() -> str:
    # Karmaşıklık tam 16 (eşik 15): 16 düz `if`, her biri +1.
    govde = "".join(f"  if (x === {i}) s += {i};\n" for i in range(1, 17))
    return f"export function karmasik(x: number): number {{\n  let s = 0;\n{govde}  return s;\n}}\n"


def uzun() -> str:
    # Gövdesi tam 51 satır (eşik 50): let + 49 toplama + return.
    govde = "".join(f"  x += {i};\n" for i in range(1, 50))
    return f"export function uzun(): number {{\n  let x = 0;\n{govde}  return x;\n}}\n"


def kapsanmayan() -> str:
    # core.ts'e çağrılmayan, dallı büyük bir fonksiyon: çekirdek kapsaması %80'in altına düşer.
    govde = "".join(f"  if (x === {i}) return {i};\n" for i in range(1, 151))
    return f"\nexport function kapsanmayan(x: number): number {{\n{govde}  return 0;\n}}\n"


def yasak_import(urun: Path) -> None:
    yol = urun / CORE
    metin = oku(yol)
    if metin:  # sed '1i': boş dosyada GNU sed bir şey yapmaz
        yaz(yol, 'import "hono";\n' + metin)


def kopya(urun: Path) -> None:
    yaz(urun / KIR, KOPYA)
    yaz(urun / "src/shared/kir-kopya.ts", KOPYA)


def cok_parametre(urun: Path) -> None:
    yaz(
        urun / KIR,
        "export function cok(a: number, b: number, c: number, d: number, e: number): number {\n"
        "  return a + b + c + d + e;\n}\n",
    )


def uzun_dosya(urun: Path) -> None:
    yaz(urun / KIR, "".join(f"export const sabit{i} = {i};\n" for i in range(1, 302)))


def esik_500(urun: Path) -> None:
    # Eşik biome.json overrides'ında 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
    yol = urun / "biome.json"
    with yol.open(encoding="utf-8") as f:
        ayar = json.load(f)
    kural = {"level": "error", "options": {"maxLines": 500}}
    ayar.setdefault("overrides", []).append(
        {"includes": ["src/**/*.ts"], "linter": {"rules": {"style": {"noExcessiveLinesPerFile": kural}}}}
    )
    with yol.open("w", encoding="utf-8") as f:
        json.dump(ayar, f, indent=2)


def sifir_modul(urun: Path) -> None:
    # taranan yol dışarıda bırakılır: depcruise hiçbir modül taramaz ve yine de "ihlal yok" der
    yol = urun / ".dependency-cruiser.cjs"
    eski = "  options: {"
    yeni = '  options: {\n    exclude: { path: "^src" },'
    satirlar = oku(yol).splitlines(keepends=True)
    yaz(yol, "".join(yeni + s[len(eski) :] if s.startswith(eski) else s for s in satirlar))
    if 'exclude: { path: "^src" }' not in oku(yol):
        raise SystemExit(1)


SENARYOLAR: dict[str, Callable[[Path], None]] = {
    "yasak-import-core-hono": yasak_import,
    "karmasiklik": lambda u: yaz(u / KIR, karmasik()),
    "uzun-fonksiyon": lambda u: yaz(u / KIR, uzun()),
    "ic-ice-blok": lambda u: yaz(u / KIR, IC_ICE),
    "kopya-blok": kopya,
    "cok-parametre": cok_parametre,
    "uzun-dosya": uzun_dosya,
    "uzun-dosya-biome": uzun_dosya,
    "esik-500": esik_500,
    "yeni-bastirma": lambda u: yaz(
        u / KIR, "// biome-ignore lint/style/noNonNullAssertion: kir senaryosu\nexport const kirBastirma = 1;\n"
    ),
    "mimari-yer-tutucu": lambda u: yaz(u / "docs/MIMARI.md", "\n{" + "{ x }}\n", "a"),
    "sifir-modul": sifir_modul,
    "kapsama-dusuk": lambda u: yaz(u / CORE, kapsanmayan(), "a"),
}


def uygula(ad: str, urun: Path) -> int:
    core = urun / CORE
    if not core.is_file():
        sys.stderr.write(f"core.ts yok: {core}\n")
        return 1
    islev = SENARYOLAR.get(ad)
    if islev is None:
        sys.stderr.write(f"bilinmeyen kapı: {ad}\n")
        return 2
    islev(urun)
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        return uygula(argv[1], Path(argv[2]))
    sys.stderr.write("kullanım: hono-workers.py liste | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
