#!/usr/bin/env bash
# Her yığın için ortak kapı kırma eklentisi: zizmor (iş akışı güvenlik denetimi, scripts/arac.sh).
#   ortak.zizmor.sh liste [<ürün>]            -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   ortak.zizmor.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: pull_request_target tetikleyicisi (dangerous-triggers) ve SHA'ya sabitlenmemiş eylem
# (unpinned-uses). Bozma yeni bir iş akışı dosyası ekler; geri alınca (git clean) dosya silinir.
set -euo pipefail

liste() {
  cat <<'L'
zizmor-pull-request-target|bash scripts/arac.sh zizmor --offline --no-progress .github/workflows|dangerous-triggers
zizmor-sabitlenmemis-eylem|bash scripts/arac.sh zizmor --offline --no-progress .github/workflows|unpinned-uses
L
}

uygula() {
  local ad="$1" urun="$2" dosya
  [ -d "$urun/.github/workflows" ] || { echo "iş akışı dizini yok: $urun/.github/workflows" >&2; exit 1; }
  dosya="$urun/.github/workflows/kir-zizmor.yml"
  case "$ad" in
    zizmor-pull-request-target)
      cat >"$dosya" <<'Y'
name: kir
on:
  pull_request_target:
permissions:
  contents: read
jobs:
  kir:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - run: echo kir
Y
      ;;
    zizmor-sabitlenmemis-eylem)
      cat >"$dosya" <<'Y'
name: kir
on:
  push:
permissions:
  contents: read
jobs:
  kir:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
Y
      ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: ortak.zizmor.sh liste [<ürün>] | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
