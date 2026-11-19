#!/usr/bin/env bash
# vite-react platform katmanı kapılarını bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   vite-react.platform.sh liste [<ürün>]     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   vite-react.platform.sh uygula <ad> <ürün> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Platform satırları her vite-react ürününde geçerlidir; Tauri satırları yalnız .copier-answers.yml'de
# `masaustu: true` ise listelenir.
set -euo pipefail

masaustu_mu() {
  [ -f "${1:-}/.copier-answers.yml" ] && grep -Eq '^masaustu: *true *$' "$1/.copier-answers.yml"
}

liste() {
  cat <<'L'
features-platform|npm run sinir|features-not-to-platform
web-tauri|npm run sinir|platform-web-not-to-tauri
platform-app|npm run sinir|platform-not-to-app
min-version|npm run test|min_version
surum-uyumsuz|npm run build|surum\.json version
L
  if masaustu_mu "${1:-}"; then
    cat <<'L'
tauri-pubkey-bozuk|node scripts/tauri-dogrula.mjs|updater\.pubkey geçersiz
tauri-endpoint-http|node scripts/tauri-dogrula.mjs|updater\.endpoints yalnız https
tauri-izin-genis|node scripts/tauri-dogrula.mjs|izin izinli listede değil
tauri-imza-kimligi|node scripts/tauri-dogrula.mjs|bundle\.macOS\.signingIdentity "-" olmalı
tauri-anahtar-duz-metin|node scripts/tauri-dogrula.mjs|yalnız secrets bağlamından
L
  fi
}

uygula() {
  local ad="$1" urun="$2"
  local conf="$urun/src-tauri/tauri.conf.json" yetki="$urun/src-tauri/capabilities/default.json"
  local akis="$urun/.github/workflows/masaustu-surum.yml"
  case "$ad" in
    features-platform)
      # features/ platform adaptörünü import eder (yön tersine döner).
      sed -i '1i import "../../../platform/web/bildirim.ts";' "$urun/src/features/tasks/components/TaskList.tsx" ;;
    web-tauri)
      mkdir -p "$urun/src/platform/tauri"
      printf 'export const kir = 1;\n' >"$urun/src/platform/tauri/kir.ts"
      sed -i '1i import "../tauri/kir.ts";' "$urun/src/platform/web/bildirim.ts" ;;
    platform-app)
      sed -i '1i import "../../app/compose.ts";' "$urun/src/platform/web/bildirim.ts" ;;
    min-version | surum-uyumsuz)
      python3 - "$urun/public/surum.json" "$ad" <<'PY'
import json
import sys

yol, ad = sys.argv[1], sys.argv[2]
bilgi = json.load(open(yol, encoding="utf-8"))
# min-version: desteklenen en eski sürüm yayınlanan sürümü aşar; surum-uyumsuz: package.json ile ayrışır.
bilgi["min_version" if ad == "min-version" else "version"] = "99.0.0"
json.dump(bilgi, open(yol, "w", encoding="utf-8"))
PY
      ;;
    tauri-pubkey-bozuk) sed -i 's/"pubkey": "[^"]*"/"pubkey": "yanlis anahtar"/' "$conf"
      grep -q 'yanlis anahtar' "$conf" ;;
    tauri-endpoint-http) sed -i 's#"https://github.com#"http://github.com#' "$conf"
      grep -q 'http://github.com' "$conf" ;;
    tauri-izin-genis) sed -i 's#"core:default"#"core:default", "fs:default"#' "$yetki"
      grep -q 'fs:default' "$yetki" ;;
    tauri-imza-kimligi) sed -i 's#"signingIdentity": "-"#"signingIdentity": "Developer ID Application: Kurgusal"#' "$conf"
      grep -q 'Developer ID Application: Kurgusal' "$conf" ;;
    tauri-anahtar-duz-metin) sed -i 's#\${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}#dW50cnVzdGVk#' "$akis"
      grep -q 'dW50cnVzdGVk' "$akis" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: vite-react.platform.sh liste [<ürün>] | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
