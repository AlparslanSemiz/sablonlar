#!/usr/bin/env bash
# hono-workers ürününde kapıları bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   hono-workers.sh liste                    -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   hono-workers.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: core'a yasak import (sinir), aşırı karmaşık/uzun fonksiyon ve çok parametre (biome),
# uzun dosya, 0 taranan modül (sinir), kapsama düşüşü.
set -euo pipefail

liste() {
  cat <<'L'
yasak-import-core-hono|npm run sinir|cekirdek-hono-import-etmez
karmasik-fonksiyon|npm run lint|noExcessiveCognitiveComplexity
uzun-fonksiyon|npm run lint|noExcessiveLinesPerFunction
cok-parametre|npm run lint|useMaxParams
uzun-dosya|npm run uzunluk|Dosya uzunluğu kapısı kırıldı
sifir-modul|npm run sinir|taranan modül sayısı 0
kapsama-dusuk|npm run test|does not meet
L
}

karmasik_fonksiyon() {
  cat <<'T'
export function karmasik(a: number, b: number, c: number): number {
  let sonuc = 0;
  for (let i = 0; i < a; i++) {
    if (i % 2 === 0) {
      for (let j = 0; j < b; j++) {
        if (j % 3 === 0) {
          if (c > j) {
            sonuc += i * j;
          } else if (c < i) {
            sonuc -= 1;
          } else {
            sonuc += 1;
          }
        }
      }
    }
  }
  return sonuc;
}
T
}

uzun_fonksiyon() {
  echo "export function uzun(): number {"
  echo "  let x = 0;"
  for i in $(seq 1 60); do echo "  x += $i;"; done
  echo "  return x;"
  echo "}"
}

# core.ts'e çağrılmayan, dallı büyük bir fonksiyon: çekirdek kapsaması %80'in altına düşer.
kapsanmayan_fonksiyon() {
  echo "export function kapsanmayan(x: number): number {"
  for i in $(seq 1 150); do echo "  if (x === $i) return $i;"; done
  echo "  return 0;"
  echo "}"
}

uygula() {
  local ad="$1" urun="$2" core="$2/src/features/links/core.ts" kir="$2/src/shared/kir.ts"
  [ -f "$core" ] || { echo "core.ts yok: $core" >&2; exit 1; }
  case "$ad" in
    yasak-import-core-hono) sed -i '1i import "hono";' "$core" ;;
    karmasik-fonksiyon) karmasik_fonksiyon >"$kir" ;;
    uzun-fonksiyon) uzun_fonksiyon >"$kir" ;;
    cok-parametre)
      printf 'export function cok(a: number, b: number, c: number, d: number, e: number): number {\n  return a + b + c + d + e;\n}\n' >"$kir" ;;
    uzun-dosya) for i in $(seq 1 320); do echo "export const sabit$i = $i;"; done >"$kir" ;;
    sifir-modul)
      # taranan yol dışarıda bırakılır: depcruise hiçbir modül taramaz ve yine de "ihlal yok" der
      sed -i 's#^  options: {#  options: {\n    exclude: { path: "^src" },#' "$urun/.dependency-cruiser.cjs"
      grep -q 'exclude: { path: "^src" }' "$urun/.dependency-cruiser.cjs" ;;
    kapsama-dusuk) { echo; kapsanmayan_fonksiyon; } >>"$core" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: hono-workers.sh liste | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
