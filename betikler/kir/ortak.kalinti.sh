#!/usr/bin/env bash
# Her yığın için ortak kapı kırma eklentisi: çakışma kalıntısı (scripts/kapi_ek.py; check_gates ve lefthook).
#   ortak.kalinti.sh liste [<ürün>]            -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   ortak.kalinti.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Çakışma işaretleri bu dosyada satır başında yazılmaz: printf ile üretilir. Senaryolar: sol işaret,
# sağ işaret, ortadaki 7 '=' satırı, .rej, .orig, kapı betiği doğrudan ve lefthook pre-commit (yalnız
# node_modules/.bin/lefthook olan ürünlerde; python-cli'da lefthook sistem kurulumudur).
set -euo pipefail

liste() {
  local urun="${1:-}"
  cat <<'L'
kalinti-sol-isaret|python3 scripts/check_gates.py|isareti '<{7}'
kalinti-sag-isaret|python3 scripts/check_gates.py|isareti '>{7}'
kalinti-orta-cizgi|python3 scripts/check_gates.py|isareti '={7}'
kalinti-rej|python3 scripts/check_gates.py|\.rej dosyasi
kalinti-orig|python3 scripts/check_gates.py|\.orig dosyasi
kalinti-cli|python3 scripts/kapi_ek.py kalinti|CAKISMA KALINTISI
L
  if [ -n "$urun" ] && [ -x "$urun/node_modules/.bin/lefthook" ]; then
    echo "kalinti-lefthook|npx --no-install lefthook run pre-commit --command kalinti --file kir-kalinti.txt --no-auto-install --force|CAKISMA KALINTISI"
  fi
}

# 7 karakterlik işaret: $1 karakter, ardından $2 (boş ya da " dal").
isaret() { printf '%*s' 7 '' | tr ' ' "$1"; printf '%s\n' "$2"; }

uygula() {
  local ad="$1" urun="$2" dosya="$2/kir-kalinti.txt"
  [ -d "$urun" ] || { echo "ürün dizini yok: $urun" >&2; exit 1; }
  case "$ad" in
    kalinti-sol-isaret) { printf 'a\n'; isaret '<' ' HEAD'; printf 'b\n'; } >"$dosya" ;;
    kalinti-sag-isaret) { printf 'a\n'; isaret '>' ' dal'; printf 'b\n'; } >"$dosya" ;;
    kalinti-orta-cizgi) { printf 'a\n'; isaret '=' ''; printf 'b\n'; } >"$dosya" ;;
    kalinti-rej) printf 'yama artigi\n' >"$urun/yama.rej" ;;
    kalinti-orig) printf 'eski surum\n' >"$urun/yama.orig" ;;
    kalinti-cli | kalinti-lefthook) { isaret '<' ' HEAD'; printf 'x\n'; isaret '=' ''; printf 'y\n'; isaret '>' ' dal'; } >"$dosya" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: ortak.kalinti.sh liste [<ürün>] | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
