#!/usr/bin/env bash
# hono-workers worker boyutu bütçesini bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   hono-workers.boyut.sh liste [<ürün>]     -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   hono-workers.boyut.sh uygula <ad> <ürün> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryo: scripts.boyut içindeki `--sinir` değeri 500'e büyütülür (worker_kb eşiğinin üstü); check_gates
# (kapi_ek.py) ürüne üretilmiş worker_kb ile karşılaştırır. Worker'ın kendi aşımı (paket büyüyünce
# worker-boyutu.mjs kırmızı) hono-workers.sh'tedir.
set -euo pipefail

liste() {
  cat <<'L'
boyut-sinir-gevsetme|npm run kapi|--sinir 500 > worker_kb [0-9]+ kB
L
}

uygula() {
  local ad="$1" urun="$2"
  case "$ad" in
    boyut-sinir-gevsetme)
      python3 - "$urun/package.json" <<'PY'
import json
import re
import sys

yol = sys.argv[1]
paket = json.load(open(yol, encoding="utf-8"))
boyut = paket["scripts"]["boyut"]
yeni = re.sub(r"--sinir[=\s]+[0-9.]+", "--sinir 500", boyut)
if yeni == boyut:
    sys.exit("scripts.boyut içinde --sinir bulunamadı")
paket["scripts"]["boyut"] = yeni
json.dump(paket, open(yol, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
PY
      ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: hono-workers.boyut.sh liste [<ürün>] | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
