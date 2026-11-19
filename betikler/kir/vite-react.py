#!/usr/bin/env python3
"""vite-react ürününde kapıları bilerek kırar (gorev.py dene çağırır; yalnız urun seviyesi).

  vite-react.py liste                     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
  vite-react.py uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
"""

from __future__ import annotations

import glob
import json
import re
import sys
from pathlib import Path

LISTE = r"""yasak-import-core-react|npm run sinir|core-is-pure
yasak-global-core-localstorage|npm run lint|noRestrictedGlobals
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


def yaz(yol: Path, metin: str, mod: str = "w") -> None:
    with yol.open(mod, encoding="utf-8", errors="surrogateescape", newline="") as f:
        f.write(metin)


def oku(yol: Path) -> str:
    with yol.open(encoding="utf-8", errors="surrogateescape", newline="") as f:
        return f.read()


def sed_degistir(yol: Path, desen: str, yeni: str) -> None:
    """sed -i 's/desen/yeni/': her satırda ilk eşleşme."""
    try:
        satirlar = oku(yol).split("\n")
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None
    rx = re.compile(desen)
    yaz(yol, "\n".join(rx.sub(lambda _: yeni, s, count=1) for s in satirlar))


def sed_basa_ekle(yol: Path, satir: str) -> None:
    """sed -i '1i satir': ilk satırdan önce ekler (boş dosyada hiçbir şey yapmaz)."""
    try:
        metin = oku(yol)
    except FileNotFoundError:
        sys.stderr.write(f"sed: {yol} okunamıyor\n")
        raise SystemExit(2) from None
    if metin:
        yaz(yol, satir + "\n" + metin)


def karmasik_fonksiyon() -> str:
    # Karmaşıklık tam 16 (eşik 15): 16 düz `if`, her biri +1.
    govde = "".join(f"  if (x === {i}) s += {i};\n" for i in range(1, 17))
    return f"export function karmasik(x: number): number {{\n  let s = 0;\n{govde}  return s;\n}}\n"


def uzun_fonksiyon() -> str:
    # Gövdesi tam 51 satır (Biome gövde satırlarını sayar; eşik 50): let + 49 toplama + return.
    govde = "".join(f"  x += {i};\n" for i in range(1, 50))
    return f"export function uzun(): number {{\n  let x = 0;\n{govde}  return x;\n}}\n"


def esik_500(yol: Path) -> None:
    # Eşik biome.json overrides'ında 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
    with yol.open(encoding="utf-8") as f:
        ayar = json.load(f)
    kural = {"level": "error", "options": {"maxLines": 500}}
    ayar.setdefault("overrides", []).append(
        {"includes": ["src/**/*.ts"], "linter": {"rules": {"style": {"noExcessiveLinesPerFile": kural}}}}
    )
    with yol.open("w", encoding="utf-8") as f:
        json.dump(ayar, f, indent=2)


def kapsama_dusuk(urun: Path) -> None:
    desenler = [
        f"{urun}/src/features/tasks/yedek.test.ts",
        f"{urun}/src/features/tasks/local-storage-store.test.ts",
        f"{glob.escape(str(urun))}/src/features/tasks/components/*.test.tsx",
    ]
    for desen in desenler:
        for yol in glob.glob(desen) or [desen]:
            Path(yol).unlink(missing_ok=True)


def uygula(ad: str, kok: str) -> int:
    urun = Path(kok)
    core = urun / "src/features/tasks/core.ts"
    kir = urun / "src/shared/kir.ts"
    if ad == "yasak-import-core-react":
        sed_basa_ekle(core, 'import "react";')
    elif ad == "yasak-global-core-localstorage":
        yaz(core, '\nexport const kirik = (): string | null => localStorage.getItem("x");\n', "a")
    elif ad == "karmasiklik":
        yaz(kir, karmasik_fonksiyon())
    elif ad == "uzun-fonksiyon":
        yaz(kir, uzun_fonksiyon())
    elif ad == "ic-ice-blok":
        yaz(kir, IC_ICE)
    elif ad == "kopya-blok":
        yaz(kir, KOPYA)
        yaz(urun / "src/shared/kir-kopya.ts", KOPYA)
    elif ad == "cok-parametre":
        yaz(
            kir,
            "export function cok(a: number, b: number, c: number, d: number, e: number): number {\n"
            "  return a + b + c + d + e;\n}\n",
        )
    elif ad in ("uzun-dosya", "uzun-dosya-biome"):
        yaz(kir, "".join(f"export const sabit{i} = {i};\n" for i in range(1, 302)))
    elif ad == "esik-500":
        esik_500(urun / "biome.json")
    elif ad == "yeni-bastirma":
        yaz(kir, "// biome-ignore lint/style/noNonNullAssertion: kir senaryosu\nexport const kirBastirma = 1;\n")
    elif ad == "mimari-yer-tutucu":
        yaz(urun / "docs/MIMARI.md", "\n{" + "{ x }}\n", "a")
    elif ad == "sifir-modul":
        # yapılandırma yolu yanlış: hiçbir modül taranmaz, depcruise yine de "ihlal yok" der
        yol = urun / ".dependency-cruiser.cjs"
        sed_degistir(yol, r'includeOnly: "\^src\|', 'includeOnly: "^yok-boyle-bir-yol|')
        return 0 if "yok-boyle-bir-yol" in oku(yol) else 1
    elif ad == "kapsama-dusuk":
        kapsama_dusuk(urun)
    else:
        sys.stderr.write(f"bilinmeyen kapı: {ad}\n")
        return 2
    return 0


def main(argv: list[str]) -> int:
    if argv[:1] == ["liste"]:
        sys.stdout.write(LISTE)
        return 0
    if argv[:1] == ["uygula"]:
        if len(argv) != 3:
            sys.stderr.write("kullanım: uygula <ad> <ürün>\n")
            return 2
        try:
            return uygula(argv[1], argv[2])
        except OSError as hata:
            sys.stderr.write(f"HATA: {hata}\n")
            return 1
    sys.stderr.write("kullanım: vite-react.py liste | uygula <ad> <ürün>\n")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
