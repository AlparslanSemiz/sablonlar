#!/usr/bin/env bash
# Şablondan bir ürün üretir ve dener: üretim, kurulum, `make kontrol`, kapı kırma, copier update.
#
# Kullanım:
#   betikler/uret-ve-dene.sh <yigin> <seviye> [hedef] [--ad X] [--ozellik Y] [--veri k=v]...
#                            [--adim uret,kur,kontrol,e2e,kir,update]
#   yigin: hono-workers | python-cli | vite-react;  seviye: prototip | urun
#   hedef verilmezse ürün geçici dizinde üretilir ve iş bitince silinir (SAKLA=1 ile kalır).
#
# Akış: çalışma ağacı (commit edilmemiş değişiklikler dahil) geçici bir git kopyasına alınır,
# v0.0.1 etiketi atılır, ürün `copier copy --vcs-ref v0.0.1` ile oradan üretilir (böylece
# `copier update` gerçek koşullarda denenir), ürün commit'lenir, bağımlılıklar kurulur ve
# `make kontrol` çalışır. seviye=urun ise betikler/kir/<yigin>.sh varsa kapılar bilerek kırılır:
#   kir/<yigin>.sh liste                 -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   kir/<yigin>.sh uygula <ad> <urun>    -> bozmayı üründe uygular
# Her bozmadan sonra kapı kırmızı, geri alınınca (git ile) yeşil olmalı. Sonda şablon kopyasında
# bir düzeltme commit'i + v0.0.2 etiketi atılır; üründe `copier update --defaults` yalnız
# düzeltmeyi (DUZELTME.md) ve .copier-answers.yml'deki _commit satırını getirmelidir.
# Ortam: COPIER (öntanımlı: uvx copier@<copier.yml'deki sürüm>), KIR_DIZINI, SAKLA, ZAMAN_ASIMI (sn, 600).
set -euo pipefail

KOK="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ZAMAN_ASIMI="${ZAMAN_ASIMI:-600}"
KIR_DIZINI="${KIR_DIZINI:-$KOK/betikler/kir}"
GIT_AYAR=(-c user.name="sablon test" -c user.email="sablon@example.invalid" -c commit.gpgsign=false
  -c core.hooksPath=/dev/null -c init.defaultBranch=main)

hata() { echo "HATA: $*" >&2; exit 1; }
adim() { echo; echo "== $*"; }

[ $# -ge 2 ] || hata "kullanım: uret-ve-dene.sh <yigin> <seviye> [hedef] [--ad X] [--ozellik Y]"
YIGIN="$1"; SEVIYE="$2"; shift 2
case "$YIGIN" in hono-workers | python-cli | vite-react) ;; *) hata "bilinmeyen yığın: $YIGIN" ;; esac
case "$SEVIYE" in prototip | urun) ;; *) hata "bilinmeyen seviye: $SEVIYE" ;; esac

HEDEF=""; VERI=(); ADIMLAR="uret,kur,kontrol,kir,update"
if [ $# -gt 0 ] && [[ "$1" != --* ]]; then HEDEF="$1"; shift; fi
while [ $# -gt 0 ]; do
  [ $# -ge 2 ] || hata "$1 için değer yok"
  case "$1" in
    --ad) VERI+=(--data "ad=$2") ;;
    --ozellik) VERI+=(--data "ozellik=$2") ;;
    --veri) VERI+=(--data "$2") ;;
    --adim) ADIMLAR="$2" ;;
    *) hata "bilinmeyen seçenek: $1" ;;
  esac
  shift 2
done
adim_var() { [[ ",$ADIMLAR," == *",$1,"* ]]; }

if [ -z "${COPIER:-}" ]; then
  SURUM="$(sed -n 's/^_min_copier_version: *"\{0,1\}\([0-9][0-9.]*\).*/\1/p' "$KOK/copier.yml")"
  [ -n "$SURUM" ] || hata "copier.yml'de _min_copier_version okunamadı"
  COPIER="uvx copier@$SURUM"
fi

TMP="$(mktemp -d)"
temizle() { if [ -z "${SAKLA:-}" ]; then rm -rf "$TMP"; else echo "saklandı: $TMP"; fi; }
trap temizle EXIT
SABLON="$TMP/sablon"
URUN="${HEDEF:-$TMP/urun}"
if [ -e "$URUN" ] && [ -n "$(ls -A "$URUN" 2>/dev/null)" ]; then hata "hedef boş değil: $URUN"; fi
mkdir -p "$URUN"; URUN="$(cd "$URUN" && pwd)"

kos() { timeout "$ZAMAN_ASIMI" "$@"; }

sablon_kopyasi() {
  adim "şablon kopyası (çalışma ağacı) -> $SABLON, etiket v0.0.1"
  mkdir -p "$SABLON"
  (cd "$KOK" && git ls-files -z --cached --others --exclude-standard |
    while IFS= read -r -d '' f; do [ -e "$f" ] && printf '%s\0' "$f"; done |
    tar --null -T - -cf -) | tar -xf - -C "$SABLON"
  git -C "$SABLON" "${GIT_AYAR[@]}" init -q
  git -C "$SABLON" "${GIT_AYAR[@]}" add -A
  git -C "$SABLON" "${GIT_AYAR[@]}" commit -q -m "sablon: deneme kopyasi"
  git -C "$SABLON" "${GIT_AYAR[@]}" tag v0.0.1
}

uret() {
  adim "copier copy $YIGIN/$SEVIYE"
  # shellcheck disable=SC2086
  kos $COPIER copy --vcs-ref v0.0.1 --defaults --overwrite \
    --data "yigin=$YIGIN" --data "seviye=$SEVIYE" "${VERI[@]}" "$SABLON" "$URUN"
  [ -f "$URUN/.copier-answers.yml" ] || hata ".copier-answers.yml üretilmedi"
  git -C "$URUN" "${GIT_AYAR[@]}" init -q
  git -C "$URUN" "${GIT_AYAR[@]}" add -A
  git -C "$URUN" "${GIT_AYAR[@]}" commit -q -m "ilk: sablondan uretildi"
}

kur() {
  adim "kurulum"
  if [ "$YIGIN" = python-cli ]; then
    # Python ürününde yalnız jscpd için Node araçları var (yaşam döngüsü betiği yok).
    (cd "$URUN" && kos uv sync --locked -q && kos npm ci --ignore-scripts --silent)
  else
    (cd "$URUN" && kos npm ci --ignore-scripts --silent)
  fi
}

e2e() {
  [ "$YIGIN" = vite-react ] || hata "e2e adımı yalnız vite-react için"
  adim "playwright e2e"
  (cd "$URUN" && kos npx playwright install chromium && kos npm run e2e)
}

kontrol() {
  adim "make kontrol"
  (cd "$URUN" && kos make kontrol)
}

geri_al() {
  [ "$(git -C "$URUN" rev-parse --show-toplevel)" = "$URUN" ] || hata "ürün git kökü değil, geri alma reddedildi"
  git -C "$URUN" restore --worktree --source=HEAD -- .
  git -C "$URUN" clean -fdq
}

kapi_kir() {
  local betik="$KIR_DIZINI/$YIGIN.sh"
  if [ "$SEVIYE" != urun ] || [ ! -f "$betik" ]; then
    adim "kapı kırma atlandı (seviye=$SEVIYE, betik: $([ -f "$betik" ] && echo var || echo yok))"
    return 0
  fi
  local ad komut regex cikti="$TMP/kir.cikti"
  while IFS='|' read -r ad komut regex; do
    [ -n "$ad" ] || continue
    adim "kapı kır: $ad"
    bash "$betik" uygula "$ad" "$URUN"
    if (cd "$URUN" && kos bash -c "$komut") >"$cikti" 2>&1; then
      cat "$cikti"; hata "kapı '$ad' kırılmadı (komut 0 döndü): $komut"
    fi
    grep -Eq "$regex" "$cikti" || { cat "$cikti"; hata "kapı '$ad' beklenen çıktıyı vermedi: /$regex/"; }
    echo "kırmızı (beklenen): $(grep -Em1 "$regex" "$cikti")"
    geri_al
    (cd "$URUN" && kos bash -c "$komut") >"$cikti" 2>&1 || { cat "$cikti"; hata "geri aldıktan sonra kapı '$ad' yeşile dönmedi"; }
    echo "geri alındı, yeşil: $komut"
  done < <(bash "$betik" liste)
}

update_dene() {
  adim "copier update (şablonda düzeltme -> v0.0.2)"
  [ -z "$(git -C "$URUN" status --porcelain)" ] || hata "update öncesi ürün temiz değil"
  printf '# Düzeltme\n\nŞablondaki bir düzeltme `copier update` ile geldi.\n' >"$SABLON/yigin/$YIGIN/DUZELTME.md"
  git -C "$SABLON" "${GIT_AYAR[@]}" add -A
  git -C "$SABLON" "${GIT_AYAR[@]}" commit -q -m "sablon: duzeltme"
  git -C "$SABLON" "${GIT_AYAR[@]}" tag v0.0.2
  # shellcheck disable=SC2086
  (cd "$URUN" && kos $COPIER update --defaults --vcs-ref v0.0.2)
  local fark beklenen
  fark="$(git -C "$URUN" status --porcelain | sed 's/^ *[A-Z?]* *//' | LC_ALL=C sort)"
  beklenen="$(printf '.copier-answers.yml\nDUZELTME.md\n')"
  [ "$fark" = "$beklenen" ] || { echo "fark:"; git -C "$URUN" status --short; hata "update beklenenden farklı dosyalar bıraktı"; }
  grep -q '^_commit: v0.0.2' "$URUN/.copier-answers.yml" || hata "answers _commit v0.0.2 olmadı"
  if grep -rlE '^(<<<<<<<|>>>>>>>) ' "$URUN" --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.venv >/dev/null \
    || find "$URUN" -name '*.rej' -not -path '*/node_modules/*' | grep -q .; then
    hata "update çakışma işareti ya da .rej bıraktı"
  fi
  echo "update: yalnız DUZELTME.md ve .copier-answers.yml değişti"
}

sablon_kopyasi
adim_var uret && uret
adim_var kur && kur
adim_var kontrol && kontrol
adim_var e2e && e2e
adim_var kir && kapi_kir
adim_var update && update_dene
adim "TAMAM: $YIGIN/$SEVIYE ($URUN)"
