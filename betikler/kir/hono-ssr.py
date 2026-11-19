#!/usr/bin/env python3
"""hono-ssr ürününde kapıları bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  hono-ssr.py liste [<ürün>]        -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  hono-ssr.py uygula <ad> <ürün>    -> bozmayı üründe uygular (geri almayı çağıran yapar: git)

Senaryolar: çekirdeğe yasak import, karmaşıklık/uzunluk/iç içe/parametre (biome), kopya kod, uzun dosya,
0 taranan modül, eşik gevşetme ve yeni bastırma (check_gates), MIMARI yer tutucusu, kapsama düşüşü,
CSRF ara katmanının sökülmesi, parola tekrar üst sınırının gevşetilmesi.
"""

from __future__ import annotations

import json
import sys
from collections.abc import Callable
from pathlib import Path

CORE = "src/features/notlar/core.ts"
KIR = "src/shared/kir.ts"

LISTE = """\
yasak-import-core-hono|npm run sinir|cekirdek-hono-import-etmez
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
kapsama-dusuk|npm run test|does not meet
csrf-yok|npx vitest run --project kenar src/index.test.tsx|CSRF denetiminde 403
parola-tekrar-gevsek|npx vitest run --project birim src/env.test.ts|PAROLA_TEKRAR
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


def yaz(urun: Path, yol: str, metin: str) -> None:
    hedef = urun / yol
    hedef.parent.mkdir(parents=True, exist_ok=True)
    hedef.write_text(metin, encoding="utf-8")


def ekle(urun: Path, yol: str, metin: str, basa: bool = False) -> None:
    eski = (urun / yol).read_text(encoding="utf-8")
    yaz(urun, yol, metin + eski if basa else eski + metin)


def degistir(urun: Path, yol: str, eski: str, yeni: str) -> None:
    metin = (urun / yol).read_text(encoding="utf-8")
    if eski not in metin:
        sys.exit(f"{yol}: beklenen metin yok: {eski!r}")
    (urun / yol).write_text(metin.replace(eski, yeni, 1), encoding="utf-8")


def karmasik() -> str:
    # Karmaşıklık tam 16 (eşik 15): 16 düz `if`, her biri +1.
    govde = "".join(f"  if (x === {i}) s += {i};\n" for i in range(1, 17))
    return f"export function karmasik(x: number): number {{\n  let s = 0;\n{govde}  return s;\n}}\n"


def uzun() -> str:
    # Gövde tam 51 satır (eşik 50).
    govde = "".join(f"  x += {i};\n" for i in range(1, 50))
    return f"export function uzun(): number {{\n  let x = 0;\n{govde}  return x;\n}}\n"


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


def esik_500(urun: Path) -> None:
    yol = urun / "biome.json"
    ayar = json.loads(yol.read_text(encoding="utf-8"))
    kural = {"level": "error", "options": {"maxLines": 500}}
    ayar.setdefault("overrides", []).append(
        {"includes": ["src/**/*.ts"], "linter": {"rules": {"style": {"noExcessiveLinesPerFile": kural}}}}
    )
    yol.write_text(json.dumps(ayar, indent=2), encoding="utf-8")


def kapsanmayan() -> str:
    govde = "".join(f"  if (x === {i}) return {i};\n" for i in range(1, 151))
    return f"\nexport function kapsanmayan(x: number): number {{\n{govde}  return 0;\n}}\n"


SENARYOLAR: dict[str, Callable[[Path], None]] = {
    "yasak-import-core-hono": lambda u: ekle(u, CORE, 'import "hono";\n', basa=True),
    "karmasiklik": lambda u: yaz(u, KIR, karmasik()),
    "uzun-fonksiyon": lambda u: yaz(u, KIR, uzun()),
    "ic-ice-blok": lambda u: yaz(u, KIR, IC_ICE),
    "kopya-blok": lambda u: (yaz(u, KIR, KOPYA), yaz(u, "src/shared/kir-kopya.ts", KOPYA)) and None,
    "cok-parametre": lambda u: yaz(
        u, KIR, "export function cok(a: number, b: number, c: number, d: number, e: number): number {\n"
        "  return a + b + c + d + e;\n}\n",
    ),
    "uzun-dosya": lambda u: yaz(u, KIR, "".join(f"export const sabit{i} = {i};\n" for i in range(1, 302))),
    "uzun-dosya-biome": lambda u: yaz(u, KIR, "".join(f"export const sabit{i} = {i};\n" for i in range(1, 302))),
    "sifir-modul": lambda u: degistir(
        u, ".dependency-cruiser.cjs", "  options: {", '  options: {\n    exclude: { path: "^src" },'
    ),
    "esik-500": esik_500,
    "yeni-bastirma": lambda u: yaz(
        u, KIR, "// biome-ignore lint/style/noNonNullAssertion: kir senaryosu\nexport const kirBastirma = 1;\n"
    ),
    "mimari-yer-tutucu": lambda u: ekle(u, "docs/MIMARI.md", "\n{" + "{ x }}\n"),
    "kapsama-dusuk": lambda u: ekle(u, CORE, kapsanmayan()),
    "csrf-yok": lambda u: degistir(
        u, "src/platform/guvenlik.ts", "[basliklar, onbellekYok, kokenDenetimi]", "[basliklar, onbellekYok]"
    ),
    "parola-tekrar-gevsek": lambda u: degistir(
        u, "src/env.ts", "PAROLA_TEKRAR_MAKS = 100_000", "PAROLA_TEKRAR_MAKS = 200_000"
    ),
}


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if len(argv) == 3 and argv[0] == "uygula":
        islev = SENARYOLAR.get(argv[1])
        if islev is None:
            sys.stderr.write(f"bilinmeyen kapı: {argv[1]}\n")
            return 2
        islev(Path(argv[2]))
        return 0
    sys.stderr.write("kullanım: hono-ssr.py liste [<ürün>] | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
