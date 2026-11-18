#!/usr/bin/env bash
# vite-react ürününde kapıları bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   vite-react.sh liste                    -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   vite-react.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
set -euo pipefail

liste() {
  cat <<'L'
yasak-import-core-react|npm run sinir|core-is-pure
yasak-global-core-localstorage|npm run lint|noRestrictedGlobals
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

uygula() {
  local ad="$1" urun="$2" core="$2/src/features/tasks/core.ts" kir="$2/src/shared/kir.ts"
  case "$ad" in
    yasak-import-core-react) sed -i '1i import "react";' "$core" ;;
    yasak-global-core-localstorage)
      printf '\nexport const kirik = (): string | null => localStorage.getItem("x");\n' >>"$core" ;;
    karmasik-fonksiyon) karmasik_fonksiyon >"$kir" ;;
    uzun-fonksiyon) uzun_fonksiyon >"$kir" ;;
    cok-parametre)
      printf 'export function cok(a: number, b: number, c: number, d: number, e: number): number {\n  return a + b + c + d + e;\n}\n' >"$kir" ;;
    uzun-dosya) for i in $(seq 1 320); do echo "export const sabit$i = $i;"; done >"$kir" ;;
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
