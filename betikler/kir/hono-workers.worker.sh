#!/usr/bin/env bash
# hono-workers Worker kapılarını (tip kayması, OpenAPI anlık görüntüsü, dry-run, paket boyutu) bilerek
# kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   hono-workers.worker.sh liste <urun>        -> hono-workers ürünlerinde ad|komut|regex satırları, aksi halde boş
#   hono-workers.worker.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: wrangler.jsonc'e değişken eklenir ama worker-configuration.d.ts yenilenmez; zod şeması
# değişir ama docs/openapi.json yenilenmez; wrangler main'i olmayan dosyaya işaret eder (dry-run);
# pakete ~300 kB sıkışmaz veri girer (worker_kb aşımı).
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: hono-workers$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
worker-tip-kaymasi|npm run tipler:kontrol|^worker-configuration\.d\.ts eski \(wrangler\.jsonc değişti\)
openapi-fark|npx vitest run --project kenar src/openapi.test.ts|docs/openapi\.json eski
worker-dry-run-main-yok|npm run boyut|dry-run başarısız
worker-kb-asimi|npm run boyut|boyut kapısı kırıldı: worker paketi
L
}

uygula() {
  local ad="$1" urun="$2"
  case "$ad" in
    worker-tip-kaymasi)
      # wrangler.jsonc'e yeni değişken (tip dosyası yenilenmedi)
      grep -q '"LOG_LEVEL": "info",' "$urun/wrangler.jsonc"
      sed -i '0,/"LOG_LEVEL": "info",/s//"LOG_LEVEL": "info",\n    "KIR_DEGISKENI": "x",/' "$urun/wrangler.jsonc" ;;
    openapi-fark)
      # sözleşme değişir: url alanı en az 2 karakter olur (docs/openapi.json'da minLength 1)
      grep -q 'url: z.string().min(1)' "$urun/src/features/links/routes.ts"
      sed -i 's/url: z.string().min(1)/url: z.string().min(2)/' "$urun/src/features/links/routes.ts" ;;
    worker-dry-run-main-yok)
      grep -q '"main": "src/index.ts"' "$urun/wrangler.jsonc"
      sed -i 's#"main": "src/index.ts"#"main": "src/yok.ts"#' "$urun/wrangler.jsonc" ;;
    worker-kb-asimi)
      # ~330 kB base64 (gzip sonrası ~250 kB): paket worker_kb'yi aşar; yan etkili satır ağaç sallamada elenmez
      printf 'Reflect.set(globalThis, "kirVeri", "%s");\n' "$(head -c 250000 /dev/urandom | base64 -w0)" >>"$urun/src/index.ts" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
