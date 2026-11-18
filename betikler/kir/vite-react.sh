#!/usr/bin/env bash
# vite-react ürününde kapıları bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   vite-react.sh liste                    -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   vite-react.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
set -euo pipefail

liste() {
  cat <<'L'
yasak-import-core-react|npm run sinir|core-is-pure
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
L
}

# Karmaşıklık tam 16 (eşik 15): 16 düz `if`, her biri +1.
karmasik_fonksiyon() {
  echo "export function karmasik(x: number): number {"
  echo "  let s = 0;"
  for i in $(seq 1 16); do echo "  if (x === $i) s += $i;"; done
  echo "  return s;"
  echo "}"
}

# Gövdesi tam 51 satır (Biome gövde satırlarını sayar; eşik 50): let + 49 toplama + return.
uzun_fonksiyon() {
  echo "export function uzun(): number {"
  echo "  let x = 0;"
  for i in $(seq 1 49); do echo "  x += $i;"; done
  echo "  return x;"
  echo "}"
}

# 4 iç içe if bloğu (eşik 3).
ic_ice_blok() {
  cat <<'T'
export function ic(a: number, b: number): number {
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
T
}

# Aynı 8 satırlık blok iki dosyada (jscpd: en az 6 satır ve 60 token).
kopya_blok() {
  cat <<'T'
export function kopyaBlok(girdi: string): string {
  const parcalar = girdi.split(",").map((p) => p.trim());
  const temiz = parcalar.filter((p) => p.length > 0);
  const buyuk = temiz.map((p) => p.toUpperCase());
  const sirali = [...buyuk].sort((a, b) => a.localeCompare(b));
  const birlesik = sirali.join(";");
  return `[${birlesik}] (${sirali.length} öğe, ${girdi.length} karakter)`;
}
T
}

uygula() {
  local ad="$1" urun="$2" core="$2/src/features/tasks/core.ts" kir="$2/src/shared/kir.ts"
  case "$ad" in
    yasak-import-core-react) sed -i '1i import "react";' "$core" ;;
    yasak-global-core-localstorage)
      printf '\nexport const kirik = (): string | null => localStorage.getItem("x");\n' >>"$core" ;;
    karmasiklik) karmasik_fonksiyon >"$kir" ;;
    uzun-fonksiyon) uzun_fonksiyon >"$kir" ;;
    ic-ice-blok) ic_ice_blok >"$kir" ;;
    kopya-blok) kopya_blok >"$kir"; kopya_blok >"${kir%.ts}-kopya.ts" ;;
    cok-parametre)
      printf 'export function cok(a: number, b: number, c: number, d: number, e: number): number {\n  return a + b + c + d + e;\n}\n' >"$kir" ;;
    uzun-dosya | uzun-dosya-biome) for i in $(seq 1 301); do echo "export const sabit$i = $i;"; done >"$kir" ;;
    esik-500)
      # Eşik biome.json overrides'ında 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
      python3 - "$urun/biome.json" <<'PY'
import json
import sys

yol = sys.argv[1]
ayar = json.load(open(yol, encoding="utf-8"))
kural = {"level": "error", "options": {"maxLines": 500}}
ayar.setdefault("overrides", []).append(
    {"includes": ["src/**/*.ts"], "linter": {"rules": {"style": {"noExcessiveLinesPerFile": kural}}}}
)
json.dump(ayar, open(yol, "w", encoding="utf-8"), indent=2)
PY
      ;;
    yeni-bastirma) printf '// biome-ignore lint/style/noNonNullAssertion: kir senaryosu\nexport const kirBastirma = 1;\n' >"$kir" ;;
    mimari-yer-tutucu) printf '\n{{ x }}\n' >>"$urun/docs/MIMARI.md" ;;
    sifir-modul)
      # yapılandırma yolu yanlış: hiçbir modül taranmaz, depcruise yine de "ihlal yok" der
      sed -i 's#includeOnly: "^src|#includeOnly: "^yok-boyle-bir-yol|#' "$urun/.dependency-cruiser.cjs"
      grep -q 'yok-boyle-bir-yol' "$urun/.dependency-cruiser.cjs" ;;
    kapsama-dusuk) rm -f "$urun"/src/features/tasks/yedek.test.ts "$urun"/src/features/tasks/local-storage-store.test.ts \
      "$urun"/src/features/tasks/components/*.test.tsx ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: vite-react.sh liste | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
