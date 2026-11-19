#!/usr/bin/env bash
# vite-react mimari kuralları (.dependency-cruiser.cjs: kural 8, çözülemeyen modül, yetim, döngü) bilerek
# kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi). Regex her zaman kural adıdır.
#   vite-react.mimari.sh liste <ürün>        -> vite-react ürünlerinde ad|komut|regex satırları, aksi halde boş
#   vite-react.mimari.sh uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: vite-react$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
mimari-platform-baglama|npm run sinir|adapters-only-from-compose: src/app/App\.tsx -> src/platform/
mimari-store-baglama|npm run sinir|adapters-only-from-compose: src/app/ErrorBoundary\.tsx -> src/features/tasks/local-storage-store
mimari-cozulemeyen-modul|npm run sinir|no-unresolvable: src/shared/kir\.ts
mimari-yetim-modul|npm run sinir|no-orphans: src/shared/kir\.ts
mimari-dongu-modul|npm run sinir|no-circular: src/shared/kir-
mimari-dongu-klasor|npm run sinir|no-circular-folders: src/(platform|shared) -> src/(platform|shared)
L
}

uygula() {
  local ad="$1" urun="$2" kir="$2/src/shared/kir.ts"
  [ -f "$urun/src/shared/ids.ts" ] || { echo "src/shared/ids.ts yok: $urun" >&2; exit 1; }
  case "$ad" in
    mimari-platform-baglama)
      # app/ (compose.ts dışı) platform adaptörünü import eder: yalnız compose.ts bağlayabilir (kural 8).
      sed -i '1i import "../platform/web/bildirim.ts";' "$urun/src/app/App.tsx" ;;
    mimari-store-baglama)
      sed -i '1i import "../features/tasks/local-storage-store.ts";' "$urun/src/app/ErrorBoundary.tsx" ;;
    mimari-cozulemeyen-modul) printf 'import "./yok-boyle-bir-dosya.ts";\n' >"$kir" ;;
    mimari-yetim-modul) printf 'export const yetim = 1;\n' >"$kir" ;;
    mimari-dongu-modul)
      printf 'import "./kir-b.ts";\n' >"$urun/src/shared/kir-a.ts"
      printf 'import "./kir-a.ts";\n' >"$urun/src/shared/kir-b.ts" ;;
    mimari-dongu-klasor)
      # shared -> platform -> shared: modül döngüsü yok, klasörler arası döngü var.
      printf 'import { kirB } from "../platform/kir-b.ts";\n\nexport const kirA = kirB;\n' >"$urun/src/shared/kir-a.ts"
      printf 'import { newId } from "../shared/ids.ts";\n\nexport const kirB = newId;\n' >"$urun/src/platform/kir-b.ts" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
