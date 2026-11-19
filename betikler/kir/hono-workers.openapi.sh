#!/usr/bin/env bash
# hono-workers: OpenAPI kırıcı değişiklik kapısı (oasdiff breaking, scripts/arac.sh). Taban ürünün
# HEAD'indeki docs/openapi.json'dur (PR'da node-kontrol.yml taban daldan okur, burada git HEAD).
#   hono-workers.openapi.sh liste [<ürün>]            -> hono-workers ürünlerinde ad|komut|regex, aksi halde boş
#   hono-workers.openapi.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryo: POST /v1/links'in başarı yanıtı (201) silinir -> oasdiff "response-success-status-removed".
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: hono-workers$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
openapi-kirici-degisiklik|git show HEAD:docs/openapi.json >.git/openapi-taban.json && bash scripts/arac.sh oasdiff breaking --fail-on ERR .git/openapi-taban.json docs/openapi.json|response-success-status-removed
L
}

uygula() {
  local ad="$1" urun="$2"
  case "$ad" in
    openapi-kirici-degisiklik)
      python3 - "$urun/docs/openapi.json" <<'PY'
import json
import sys

yol = sys.argv[1]
belge = json.load(open(yol, encoding="utf-8"))
del belge["paths"]["/v1/links"]["post"]["responses"]["201"]
with open(yol, "w", encoding="utf-8") as f:
    json.dump(belge, f, indent=2, sort_keys=True, ensure_ascii=False)
    f.write("\n")
PY
      ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: hono-workers.openapi.sh liste <ürün> | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
