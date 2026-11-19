#!/usr/bin/env bash
# astro-site mimari kuralları (.dependency-cruiser.cjs: kural 8, çözülemeyen modül, döngü) bilerek kırar
# (uret-ve-dene.sh çağırır; yalnız urun seviyesi). Regex her zaman kural adıdır. no-orphans bu yığında
# uyarı düzeyindedir (docs/adr/0006): kapıyı kırmaz, bu yüzden senaryosu yoktur; sinir.test.mjs uyarı
# listelemesini sınar.
#   astro-site.mimari.sh liste <ürün>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
#   astro-site.mimari.sh uygula <ad> <ürün>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: astro-site$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
mimari-adaptor-baglama|npm run sinir|adaptor-yalniz-baglama-noktasindan: worker/guvenlik\.ts
mimari-cozulemeyen-modul|npm run sinir|cozulemeyen-modul-yok: worker/kir\.ts
mimari-dongu-modul|npm run sinir|dongu-yok: worker/kir-
mimari-dongu-klasor|npm run sinir|dongu-yok-klasor: worker/(core|iletisim) -> worker/(core|iletisim)
L
}

uygula() {
  local ad="$1" urun="$2"
  [ -f "$urun/worker/guvenlik.ts" ] || { echo "worker/guvenlik.ts yok: $urun" >&2; exit 1; }
  case "$ad" in
    mimari-adaptor-baglama)
      # worker/guvenlik.ts (uç dosyası değil) adaptörü import eder: yalnız index.ts ve uçlar bağlayabilir (kural 8).
      sed -i '1i import "./iletisim/adaptorler";' "$urun/worker/guvenlik.ts" ;;
    mimari-cozulemeyen-modul) printf 'import "./yok-boyle-bir-dosya";\n' >"$urun/worker/kir.ts" ;;
    mimari-dongu-modul)
      printf 'import "./kir-b";\n' >"$urun/worker/kir-a.ts"
      printf 'import "./kir-a";\n' >"$urun/worker/kir-b.ts" ;;
    mimari-dongu-klasor)
      # core -> iletisim -> core: modül döngüsü yok, klasörler arası döngü var.
      printf 'import { jsonYanit } from "../core/yanit";\n\nexport const kirB = jsonYanit;\n' >"$urun/worker/iletisim/kir-b.ts"
      printf 'import { kirB } from "../iletisim/kir-b";\n\nexport const kirA = kirB;\n' >"$urun/worker/core/kir-a.ts" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
