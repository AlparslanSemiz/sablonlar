#!/usr/bin/env bash
# hono-workers zamanli profilinin kapılarını bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   hono-workers.zamanli.sh liste <urun>        -> profil seçili değilse boş; seçiliyse ad|komut|regex satırları
#   hono-workers.zamanli.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: idempotency kontrolünün kaldırılması (test kırmızı), core'dan platform import'u (sinir),
# wrangler cron'unun ISLER ile ayrışması (test kırmızı), Telegram sır doğrulamasının kaldırılması (test).
set -euo pipefail

PROFIL=zamanli
secili() {
  [ -f "$1/.copier-answers.yml" ] &&
    awk -v p="$PROFIL" '/^profiller:/ {f=1; next} /^[A-Za-z_]/ {f=0} f && $0 ~ "^ *- " p "$" {b=1} END {exit !b}' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
zamanli-idempotency|npm run test|aynı cron \+ planlı an ikinci kez gelirse bildirim tekrar gönderilmez
zamanli-core-platform|npm run sinir|cekirdek-platform-import-etmez
zamanli-cron-surukleme|npm run test|production cron'ları ISLER ile birebir aynı
zamanli-webhook-sir|npm run test|FAIL .*sır başlığı yok ya da yanlış: 401
L
}

uygula() {
  local ad="$1" urun="$2" dizin="$2/src/features/zamanli"
  [ -d "$dizin" ] || { echo "zamanli dizini yok: $dizin" >&2; exit 1; }
  case "$ad" in
    zamanli-idempotency)
      # Talep sonucu yok sayılır: yinelenen tetik de bildirim gönderir.
      grep -q 'if (!alindi) return ok("atlandi");' "$dizin/use-cases.ts"
      sed -i 's/if (!alindi) return ok("atlandi");/void alindi;/' "$dizin/use-cases.ts" ;;
    zamanli-core-platform) sed -i '1i import "../../platform/logger";' "$dizin/core.ts" ;;
    zamanli-cron-surukleme)
      # wrangler'daki production cron'u koddaki ISLER'den ayrışır.
      grep -q '"crons": \["0 6 \* \* \*"\]' "$urun/wrangler.jsonc"
      sed -i 's/"crons": \["0 6 \* \* \*"\]/"crons": ["0 7 * * *"]/' "$urun/wrangler.jsonc" ;;
    zamanli-webhook-sir)
      # Sır karşılaştırması her zaman geçer: yanlış/eksik başlık da kabul edilir.
      grep -q 'if (!sirEsit(' "$dizin/routes.ts"
      sed -i 's/if (!sirEsit(/if (false \&\& !sirEsit(/' "$dizin/routes.ts" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) shift; liste "${1:-}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: hono-workers.zamanli.sh liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
