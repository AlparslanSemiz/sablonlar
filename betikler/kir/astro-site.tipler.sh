#!/usr/bin/env bash
# astro-site Worker tipleri ve dry-run kapılarını bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   astro-site.tipler.sh liste <urun>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
#   astro-site.tipler.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: wrangler.jsonc'e değişken eklenir ama worker-configuration.d.ts yenilenmez; wrangler main'i
# olmayan dosyaya işaret eder (`wrangler deploy --dry-run`, ağsız; komut kendi derlemesini yapar).
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: astro-site$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
astro-tip-kaymasi|npm run tipler:kontrol|^worker-configuration\.d\.ts eski \(wrangler\.jsonc değişti\)
astro-dry-run-main-yok|npm run build && npm run kuru|entry-point file at "worker/yok\.ts" was not found
L
}

uygula() {
  local ad="$1" urun="$2"
  case "$ad" in
    astro-tip-kaymasi)
      # wrangler.jsonc'e yeni değişken (tip dosyası yenilenmedi)
      grep -q '"ENVIRONMENT": "production",' "$urun/wrangler.jsonc"
      sed -i 's/"ENVIRONMENT": "production",/"ENVIRONMENT": "production", "KIR_DEGISKENI": "x",/' "$urun/wrangler.jsonc" ;;
    astro-dry-run-main-yok)
      grep -q '"main": "worker/index.ts"' "$urun/wrangler.jsonc"
      sed -i 's#"main": "worker/index.ts"#"main": "worker/yok.ts"#' "$urun/wrangler.jsonc" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
