#!/usr/bin/env bash
# vite-react paket boyutu bütçesini bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   vite-react.boyut.sh liste [<ürün>]     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   vite-react.boyut.sh uygula <ad> <ürün> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: dist aşımı (public/ altına sıkıştırılamaz bir dosya; dist-tek'e girmez, çünkü o derlemede
# publicDir kapalıdır), dist-tek aşımı (JS'e gömülen sıkıştırılamaz bir dizge; dist'e de girer, ama komut
# yalnız build:tek koşar, dist önceki yeşil derlemeden kalır) ve limit gevşetme (check_gates).
# Sıkıştırılamaz içerik sabit tohumlu üretilir (rastgelelik yok: koşular aynıdır). Her komut, geri alındıktan
# sonra da çıktıyı yeniden ürettiği için bozuk çıktı yeşil sonucu etkilemez.
set -euo pipefail

liste() {
  cat <<'L'
boyut-dist-asimi|npm run build && npm run boyut|Package size limit has exceeded
boyut-dist-tek-asimi|npm run build:tek && npm run boyut|Package size limit has exceeded
boyut-limit-gevsetme|npm run kapi|limiti 500 kB > paket_kb [0-9]+ kB
L
}

# Sabit tohumlu rastgele bayt: gzip ile küçülmez. $1 bayt sayısı; çıktı base64 değil, ham bayt.
sikismaz() {
  python3 - "$1" <<'PY'
import random
import sys

sys.stdout.buffer.write(random.Random(7).randbytes(int(sys.argv[1])))
PY
}

uygula() {
  local ad="$1" urun="$2"
  [ -d "$urun/src" ] || { echo "ürün src dizini yok: $urun" >&2; exit 1; }
  case "$ad" in
    boyut-dist-asimi)
      # 130 kB sıkıştırılamaz dosya: dist ~235 kB gzip (sınır paket_kb).
      sikismaz 130000 >"$urun/public/kir.bin" ;;
    boyut-dist-tek-asimi)
      # 60.000 bayt -> 80.000 karakterlik base64 dizge, main.tsx'ten içe alınır (ağaç sallamaya takılmaz).
      { printf 'export const kir = "'; sikismaz 60000 | base64 -w0; printf '";\n'; } >"$urun/src/shared/kir.ts"
      sed -i '1i import { kir } from "./shared/kir.ts";\n(globalThis as Record<string, unknown>).kir = kir;' "$urun/src/main.tsx"
      grep -q 'shared/kir.ts' "$urun/src/main.tsx" ;;
    boyut-limit-gevsetme)
      sed -i 's/"limit": "[0-9.]* kB"/"limit": "500 kB"/' "$urun/.size-limit.json"
      grep -q '"limit": "500 kB"' "$urun/.size-limit.json" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: vite-react.boyut.sh liste [<ürün>] | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
