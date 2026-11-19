#!/usr/bin/env bash
# CI araçlarını (actionlint, zizmor, oasdiff) sabit sürüm ve sha256 ile indirir ve çalıştırır.
# Kullanım: arac.sh <actionlint|zizmor|oasdiff> [argümanlar...]
# Yalnız linux-x64 için. Arşiv ${XDG_CACHE_HOME:-~/.cache}/sablonlar-araclar altına iner; sha256
# uyuşmazsa (indirme bozuk ya da arşiv değişmiş) çıkış 1 olur ve bozuk dosya kullanılmaz.
# Sürüm ya da sha256 güncellemek: yeni arşivi indirip `sha256sum` ile hesapla, ikisini birlikte değiştir.
# zizmor yalnız `--offline` ile çağrılır (GitHub token gerekmez); bu betik argümanlara karışmaz.
set -euo pipefail

ACTIONLINT_SURUM="1.7.12"
ACTIONLINT_SHA256="8aca8db96f1b94770f1b0d72b6dddcb1ebb8123cb3712530b08cc387b349a3d8"
ACTIONLINT_URL="https://github.com/rhysd/actionlint/releases/download/v${ACTIONLINT_SURUM}/actionlint_${ACTIONLINT_SURUM}_linux_amd64.tar.gz"
ZIZMOR_SURUM="1.32.0"
ZIZMOR_SHA256="bb110cc765eca9cd7efb2e284a956be5974c60027b0970f16397d86208a9957b"
ZIZMOR_URL="https://github.com/zizmorcore/zizmor/releases/download/v${ZIZMOR_SURUM}/zizmor-x86_64-unknown-linux-gnu.tar.gz"
OASDIFF_SURUM="1.39.0"
OASDIFF_SHA256="71a85930728f367a2086077b7ae1411319421549d18473a3e8258b6451520433"
OASDIFF_URL="https://github.com/oasdiff/oasdiff/releases/download/v${OASDIFF_SURUM}/oasdiff_${OASDIFF_SURUM}_linux_amd64.tar.gz"

hata() { echo "arac.sh: $*" >&2; exit 1; }

[ $# -ge 1 ] || hata "kullanım: arac.sh <actionlint|zizmor|oasdiff> [argümanlar...]"
arac="$1"; shift
case "$arac" in
  actionlint) surum="$ACTIONLINT_SURUM"; sha="$ACTIONLINT_SHA256"; url="$ACTIONLINT_URL" ;;
  zizmor) surum="$ZIZMOR_SURUM"; sha="$ZIZMOR_SHA256"; url="$ZIZMOR_URL" ;;
  oasdiff) surum="$OASDIFF_SURUM"; sha="$OASDIFF_SHA256"; url="$OASDIFF_URL" ;;
  *) hata "bilinmeyen araç: $arac (actionlint, zizmor ya da oasdiff)" ;;
esac

onbellek="${XDG_CACHE_HOME:-$HOME/.cache}/sablonlar-araclar"
arsiv="$onbellek/$arac-$surum.tar.gz"
ikili="$onbellek/$arac-$surum/$arac"
mkdir -p "$onbellek"

sha_uyar() { [ -f "$1" ] && [ "$(sha256sum "$1" | cut -d' ' -f1)" = "$sha" ]; }

if [ ! -x "$ikili" ] || ! sha_uyar "$arsiv"; then
  rm -rf "$arsiv" "$onbellek/$arac-$surum"
  gecici="$(mktemp "$onbellek/$arac.XXXXXX")"
  trap 'rm -f "$gecici"' EXIT
  curl -sSfL --retry 2 --connect-timeout 15 --max-time 180 -o "$gecici" "$url" || hata "$arac $surum indirilemedi: $url"
  sha_uyar "$gecici" || hata "$arac $surum: sha256 uyuşmuyor (beklenen $sha, bulunan $(sha256sum "$gecici" | cut -d' ' -f1))"
  mv "$gecici" "$arsiv"
  mkdir -p "$onbellek/$arac-$surum"
  tar -xzf "$arsiv" -C "$onbellek/$arac-$surum" "$arac" || hata "$arac arşivi açılamadı"
fi

exec "$ikili" "$@"
