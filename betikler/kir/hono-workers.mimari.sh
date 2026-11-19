#!/usr/bin/env bash
# hono-workers mimari kuralları (.dependency-cruiser.cjs: kural 8, çözülemeyen modül, yetim, required zod,
# döngü) bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi). Regex her zaman kural adıdır.
#   hono-workers.mimari.sh liste <ürün>        -> hono-workers ürünlerinde ad|komut|regex satırları, aksi halde boş
#   hono-workers.mimari.sh uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: hono-workers$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
mimari-adaptor-baglama|npm run sinir|adaptor-yalniz-baglama-noktasindan: src/features/links/routes\.ts
mimari-cozulemeyen-modul|npm run sinir|cozulemeyen-modul-yok: src/shared/kir\.ts
mimari-yetim-modul|npm run sinir|yetim-modul-yok: src/shared/kir\.ts
mimari-routes-zod|npm run sinir|routes-zod-ister: src/features/kir/routes\.ts
mimari-dongu-modul|npm run sinir|dongu-yok: src/shared/kir-
mimari-dongu-klasor|npm run sinir|dongu-yok-klasor: src/(platform|shared) -> src/(platform|shared)
L
}

uygula() {
  local ad="$1" urun="$2" kir="$2/src/shared/kir.ts"
  [ -f "$urun/src/shared/ids.ts" ] || { echo "src/shared/ids.ts yok: $urun" >&2; exit 1; }
  case "$ad" in
    mimari-adaptor-baglama)
      # routes.ts adaptörü doğrudan import eder: yalnız src/index.ts bağlayabilir (kural 8).
      sed -i '1i import "./d1-store";' "$urun/src/features/links/routes.ts" ;;
    mimari-cozulemeyen-modul) printf 'import "./yok-boyle-bir-dosya";\n' >"$kir" ;;
    mimari-yetim-modul) printf 'export const yetim = 1;\n' >"$kir" ;;
    mimari-routes-zod)
      mkdir -p "$urun/src/features/kir"
      printf 'import { uuidV7 } from "../../shared/ids";\n\nexport const kir = uuidV7;\n' >"$urun/src/features/kir/routes.ts" ;;
    mimari-dongu-modul)
      printf 'import "./kir-b";\n' >"$urun/src/shared/kir-a.ts"
      printf 'import "./kir-a";\n' >"$urun/src/shared/kir-b.ts" ;;
    mimari-dongu-klasor)
      # shared -> platform -> shared: modül döngüsü yok, klasörler arası döngü var.
      printf 'import { kirB } from "../platform/kir-b";\n\nexport const kirA = kirB;\n' >"$urun/src/shared/kir-a.ts"
      printf 'import { uuidV7 } from "../shared/ids";\n\nexport const kirB = uuidV7;\n' >"$urun/src/platform/kir-b.ts" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
