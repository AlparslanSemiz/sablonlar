#!/usr/bin/env bash
# Şablondan bir ürün üretir ve dener: üretim, kurulum, `make kontrol`, kapı kırma, copier update.
#
# Kullanım:
#   betikler/uret-ve-dene.sh <yigin> <seviye> [hedef] [--ad X] [--ozellik Y] [--veri k=v]...
#                            [--veri-dosyasi <yol>] [--adim uret,guncelle,kur,kontrol,e2e,kir,update,eski,onceki]
#   yigin: hono-workers | python-cli | vite-react | astro-site;  seviye: prototip | urun
#   --veri-dosyasi: kombinasyon dosyası (betikler/kombinasyonlar/<ad>.yml: yigin, seviye ve diğer
#   cevaplar; copier --data-file olarak geçer). Dosyadaki yigin/seviye komut satırıyla aynı olmalı.
#   hedef verilmezse ürün geçici dizinde üretilir ve iş bitince silinir (SAKLA=1 ile kalır).
#
# Akış: çalışma ağacı (commit edilmemiş değişiklikler dahil) geçici bir git kopyasına alınır,
# v0.0.1 etiketi atılır, ürün `copier copy --vcs-ref v0.0.1` ile oradan üretilir (böylece
# `copier update` gerçek koşullarda denenir), ürün commit'lenir, bağımlılıklar kurulur ve
# `make kontrol` çalışır. seviye=urun ise kapılar bilerek kırılır. Betikler: kir/<yigin>.sh ve
# kir eklentileri kir/<yigin>.<ek>.sh ve her yığına ortak kir/ortak.<ek>.sh (profil/modül/özellik başına; hangisi uygulanır, eklentinin
# `liste <urun>` çıktısı belirler: üründeki .copier-answers.yml'e bakar, uygun değilse boş basar):
#   <betik> liste [<urun>]               -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   <betik> uygula <ad> <urun>           -> bozmayı üründe uygular
# Her satırın üç alanı da dolu olmalıdır: regex zorunludur, kapı başka nedenle kırmızı sayılmaz.
# Her bozmadan sonra kapı regex'e uyan çıktıyla kırmızı, geri alınınca (git ile) yeşil olmalı.
# Sonda şablon kopyasında bir düzeltme commit'i + v0.0.2 etiketi atılır; üründe
# `copier update --defaults` yalnız düzeltmeyi (DUZELTME.md) ve .copier-answers.yml'i getirmelidir.
# Ardından eski-cevap denemesi (adım `eski`): yeni soru anahtarları answers'tan silinir, kullanıcı
# değerleri (site.config.json) elle değiştirilmiş gibi commit'lenir, şablonda ikinci düzeltme
# (v0.0.3) ile `copier update` koşar; yeni profil/modül dosyası eklenmemeli, kullanıcı değerleri
# ezilmemeli (fark yine yalnız DUZELTME.md + answers).
# Önceki sürümden güncelleme (adım `onceki`): KOK'un son etiketi (git tag --sort=-v:refname) geçici bir klona
# alınır, ürün o etiketten üretilir ve commit'lenir; çalışma ağacı yalnız bu klonda geçici yerel etiketle
# (copier.yml ci_surum) işaretlenir (KOK'ta etiket oluşmaz) ve `copier update` koşar. Sonra çakışma işareti
# ve .rej kalmamalı, _commit o etiket olmalı, yeni dosyalar (worker-configuration.d.ts, docs/openapi.json,
# .size-limit.json) çakışmasız gelmeli, check_gates ve mimari_denetim yeşil kalmalı. Etiket yoksa ya da
# son etiket ci_surum'a eşitse mesajla atlanır.
# `guncelle` (öntanımlı değil; günlük duman iş akışı kullanır): üretilen ürünü en yeni bağımlılıklarla
# (npm update / uv lock --upgrade + uv sync) yeniler ve commit'ler; ardından kur ve kontrol koşar.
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
case "$YIGIN" in hono-workers | python-cli | vite-react | astro-site) ;; *) hata "bilinmeyen yığın: $YIGIN" ;; esac
case "$SEVIYE" in prototip | urun) ;; *) hata "bilinmeyen seviye: $SEVIYE" ;; esac

HEDEF=""; VERI=(); VERI_DOSYASI=""; ADIMLAR="uret,kur,kontrol,kir,update,eski,onceki"
if [ $# -gt 0 ] && [[ "$1" != --* ]]; then HEDEF="$1"; shift; fi
while [ $# -gt 0 ]; do
  [ $# -ge 2 ] || hata "$1 için değer yok"
  case "$1" in
    --ad) VERI+=(--data "ad=$2") ;;
    --ozellik) VERI+=(--data "ozellik=$2") ;;
    --veri) VERI+=(--data "$2") ;;
    --veri-dosyasi) VERI_DOSYASI="$2" ;;
    --adim) ADIMLAR="$2" ;;
    *) hata "bilinmeyen seçenek: $1" ;;
  esac
  shift 2
done
adim_var() { [[ ",$ADIMLAR," == *",$1,"* ]]; }

if [ -n "$VERI_DOSYASI" ]; then
  [ -f "$VERI_DOSYASI" ] || hata "veri dosyası yok: $VERI_DOSYASI"
  VERI_DOSYASI="$(cd "$(dirname "$VERI_DOSYASI")" && pwd)/$(basename "$VERI_DOSYASI")"
  for anahtar in yigin seviye; do
    istenen="$YIGIN"; [ "$anahtar" = seviye ] && istenen="$SEVIYE"
    dosyadaki="$(sed -n "s/^$anahtar: *['\"]\{0,1\}\([a-z-]*\).*/\1/p" "$VERI_DOSYASI" | head -n1)"
    [ "$dosyadaki" = "$istenen" ] || hata "veri dosyasında $anahtar='$dosyadaki', komut satırında '$istenen'"
  done
  VERI+=(--data-file "$VERI_DOSYASI")
fi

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

# Çalışma ağacını (commit edilmemiş değişiklikler dahil, .gitignore dışındakiler) $1 dizinine kopyalar.
calisma_agaci_aktar() {
  (cd "$KOK" && git ls-files -z --cached --others --exclude-standard |
    while IFS= read -r -d '' f; do [ -e "$f" ] && printf '%s\0' "$f"; done |
    tar --null -T - -cf -) | tar -xf - -C "$1"
}

sablon_kopyasi() {
  adim "şablon kopyası (çalışma ağacı) -> $SABLON, etiket v0.0.1"
  mkdir -p "$SABLON"
  calisma_agaci_aktar "$SABLON"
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
  case "$YIGIN" in vite-react | astro-site) ;; *) hata "e2e adımı yalnız vite-react ve astro-site için" ;; esac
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

# Bir kir betiğinin satırlarını sınar ve uygular: ad|komut|regex (üçü de dolu).
kir_betigi() {
  local betik="$1" ad komut regex cikti="$TMP/kir.cikti" satir liste grep_rc
  liste="$(bash "$betik" liste "$URUN")" || hata "$(basename "$betik") liste başarısız"
  while IFS= read -r satir; do
    [ -n "$satir" ] || continue
    IFS='|' read -r ad komut regex <<<"$satir"
    { [ -n "$ad" ] && [ -n "$komut" ] && [ -n "$regex" ]; } ||
      hata "$(basename "$betik"): satır ad|komut|regex değil (regex zorunlu): $satir"
    adim "kapı kır: $ad ($(basename "$betik"))"
    bash "$betik" uygula "$ad" "$URUN"
    if (cd "$URUN" && kos bash -c "$komut") >"$cikti" 2>&1; then
      cat "$cikti"; hata "kapı '$ad' kırılmadı (komut 0 döndü): $komut"
    fi
    # '-e': '-' ile başlayan regex grep'e seçenek olarak geçmesin. rc=1 eşleşme yok, rc=2 grep/regex hatası.
    grep_rc=0
    grep -Eq -e "$regex" "$cikti" || grep_rc=$?
    if [ "$grep_rc" -eq 1 ]; then
      cat "$cikti"; hata "kapı '$ad' beklenen çıktıyı vermedi: /$regex/"
    elif [ "$grep_rc" -ne 0 ]; then
      hata "regex/grep hatası: $regex"
    fi
    echo "kırmızı (beklenen): $(grep -Em1 -e "$regex" "$cikti")"
    geri_al
    (cd "$URUN" && kos bash -c "$komut") >"$cikti" 2>&1 || { cat "$cikti"; hata "geri aldıktan sonra kapı '$ad' yeşile dönmedi"; }
    echo "geri alındı, yeşil: $komut"
  done <<<"$liste"
}

kapi_kir() {
  local betikler=() b
  [ -f "$KIR_DIZINI/$YIGIN.sh" ] && betikler+=("$KIR_DIZINI/$YIGIN.sh")
  # Ortak eklentiler (kir/ortak.*.sh) her yığına uygulanır.
  for b in "$KIR_DIZINI/$YIGIN".*.sh "$KIR_DIZINI"/ortak.*.sh; do [ -f "$b" ] && betikler+=("$b"); done
  if [ "$SEVIYE" != urun ] || [ "${#betikler[@]}" -eq 0 ]; then
    adim "kapı kırma atlandı (seviye=$SEVIYE, betik sayısı: ${#betikler[@]})"
    return 0
  fi
  for b in "${betikler[@]}"; do kir_betigi "$b"; done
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

# Yeni soru anahtarlarının answers'tan silinmiş olduğu eski ürün: update yeni profil/modül dosyası
# eklememeli ve kullanıcı değerlerini (site.config.json) ezmemeli.
YENI_ANAHTARLAR="profiller moduller alt_alan masaustu site_sorumlu site_adres ana_dil"
eski_cevap_dene() {
  adim "eski-cevap denemesi (yeni soru anahtarları answers'tan silinir, v0.0.3)"
  git -C "$URUN" "${GIT_AYAR[@]}" add -A
  git -C "$URUN" "${GIT_AYAR[@]}" commit -q -m "ilk update sonucu"
  local silinen
  # shellcheck disable=SC2086
  silinen="$(python3 - "$URUN/.copier-answers.yml" $YENI_ANAHTARLAR <<'PY'
import re
import sys

yol, anahtarlar = sys.argv[1], set(sys.argv[2:])
satirlar = open(yol, encoding="utf-8").read().splitlines(keepends=True)
cikti, silinen, siliyor = [], [], False
for s in satirlar:
    ust = re.match(r"^([A-Za-z_]\w*):", s)
    if ust:
        siliyor = ust.group(1) in anahtarlar
        if siliyor:
            silinen.append(ust.group(1))
    if not siliyor:
        cikti.append(s)
open(yol, "w", encoding="utf-8").write("".join(cikti))
print(" ".join(silinen))
PY
)"
  if [ -z "$silinen" ]; then
    echo "eski-cevap atlandı: answers'ta yeni soru anahtarı yok"
    return 0
  fi
  echo "answers'tan silinen yeni anahtarlar: $silinen"
  local isaret="_eski_cevap_denemesi"
  if [ -f "$URUN/site.config.json" ]; then
    # Kullanıcı değerleri: yer tutucular doldurulmuş, ayrıca elle eklenmiş bir anahtar.
    sed -i 's/‹[^›]*›/Kurgusal Ornek/g' "$URUN/site.config.json"
    sed -i "0,/^{/s//{\n  \"$isaret\": \"kullanici degeri\",/" "$URUN/site.config.json"
    grep -q "$isaret" "$URUN/site.config.json" || hata "site.config.json kullanıcı değeri eklenemedi"
  fi
  git -C "$URUN" "${GIT_AYAR[@]}" add -A
  git -C "$URUN" "${GIT_AYAR[@]}" commit -q -m "kullanici: eski answers ve elle degerler"
  printf '\nİkinci düzeltme (eski-cevap denemesi).\n' >>"$SABLON/yigin/$YIGIN/DUZELTME.md"
  git -C "$SABLON" "${GIT_AYAR[@]}" add -A
  git -C "$SABLON" "${GIT_AYAR[@]}" commit -q -m "sablon: ikinci duzeltme"
  git -C "$SABLON" "${GIT_AYAR[@]}" tag v0.0.3
  # shellcheck disable=SC2086
  (cd "$URUN" && kos $COPIER update --defaults --vcs-ref v0.0.3)
  local fark beklenen
  fark="$(git -C "$URUN" status --porcelain | sed 's/^ *[A-Z?]* *//' | LC_ALL=C sort)"
  beklenen="$(printf '.copier-answers.yml\nDUZELTME.md\n')"
  [ "$fark" = "$beklenen" ] || { echo "fark:"; git -C "$URUN" status --short; hata "eski-cevap update beklenenden farklı dosyalar bıraktı (yeni profil/modül dosyası ya da ezilmiş kullanıcı değeri?)"; }
  if [ -f "$URUN/site.config.json" ]; then
    grep -q "$isaret" "$URUN/site.config.json" || hata "update site.config.json kullanıcı değerini ezdi"
    ! grep -q '‹' "$URUN/site.config.json" || hata "update site.config.json'a yer tutucu geri getirdi"
  fi
  grep -q '^_commit: v0.0.3' "$URUN/.copier-answers.yml" || hata "answers _commit v0.0.3 olmadı"
  if grep -rlE '^(<<<<<<<|>>>>>>>) ' "$URUN" --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.venv >/dev/null \
    || find "$URUN" -name '*.rej' -not -path '*/node_modules/*' | grep -q .; then
    hata "eski-cevap update çakışma işareti ya da .rej bıraktı"
  fi
  echo "eski-cevap update: yeni dosya yok, kullanıcı değerleri korundu"
}

# En yeni bağımlılıklar: npm update (--package-lock-only npm 12'de wasm paketlerinde EALLOWREMOTE ile kırılır) ve uv lock --upgrade + uv sync. Ardından
# kur (npm ci / uv sync --locked) bu kilitle çalışır; ürün commit'lenir (sonraki update adımları temiz ağaç ister).
guncelle() {
  adim "en yeni bağımlılıklar (npm update / uv lock --upgrade + uv sync)"
  if [ "$YIGIN" = python-cli ]; then
    (cd "$URUN" && kos env -u UV_LOCKED -u UV_FROZEN uv lock --upgrade && kos env -u UV_LOCKED -u UV_FROZEN uv sync -q)
  fi
  (cd "$URUN" && kos npm update --ignore-scripts --silent)
  git -C "$URUN" "${GIT_AYAR[@]}" add -A
  git -C "$URUN" "${GIT_AYAR[@]}" commit -q --allow-empty -m "guncelle: en yeni bagimliliklar"
}

# copier.yml'deki ci_surum öntanımlısı (örn. v0.4.0).
ci_surum_oku() {
  awk '/^ci_surum:/ { f = 1; next } f && /^  default:/ { print $2; exit }' "$KOK/copier.yml"
}

# Yeni dosyalar: şablonda kaynağı varsa güncellemeden sonra üründe de olmalı (çakışmasız eklenmiş).
YENI_DOSYALAR="worker-configuration.d.ts docs/openapi.json .size-limit.json"

# Önceki sürümden (KOK'un son etiketi) çalışma ağacına copier update. Her şey geçici klonda ve geçici ürün
# dizinindedir; KOK'ta etiket oluşmaz.
onceki_dene() {
  local son ci klon="$TMP/onceki-klon" onc="$TMP/onceki-urun" f
  son="$(git -C "$KOK" tag --sort=-v:refname | sed -n 1p)"
  ci="$(ci_surum_oku)"
  [ -n "$ci" ] || hata "copier.yml'de ci_surum öntanımlısı okunamadı"
  if [ -z "$son" ]; then adim "onceki atlandı: KOK'ta etiket yok"; return 0; fi
  if [ "$son" = "$ci" ]; then adim "onceki atlandı: son etiket ($son) ci_surum'a eşit; önceki sürüm yok"; return 0; fi
  if git -C "$KOK" rev-parse -q --verify "refs/tags/$ci" >/dev/null; then
    adim "onceki atlandı: ci_surum etiketi ($ci) KOK'ta zaten var"; return 0
  fi
  if ! git -C "$KOK" cat-file -e "$son:yigin/$YIGIN" 2>/dev/null; then
    adim "onceki atlandı: $son etiketinde $YIGIN yığını yok"; return 0
  fi
  adim "önceki sürümden güncelleme: $son -> çalışma ağacı ($ci, yalnız geçici klonda yerel etiket)"
  git clone -q --no-hardlinks --no-checkout "$KOK" "$klon"
  git -C "$klon" "${GIT_AYAR[@]}" checkout -q --detach "$son"
  # shellcheck disable=SC2086
  kos $COPIER copy --vcs-ref "$son" --defaults --overwrite \
    --data "yigin=$YIGIN" --data "seviye=$SEVIYE" "${VERI[@]}" "$klon" "$onc"
  git -C "$onc" "${GIT_AYAR[@]}" init -q
  git -C "$onc" "${GIT_AYAR[@]}" add -A
  git -C "$onc" "${GIT_AYAR[@]}" commit -q -m "onceki: $son sablonundan uretildi"
  # Klonda çalışma ağacını yeni sürüm olarak işaretle (ci_surum): geçici, yerel, yalnız klonda.
  git -C "$klon" "${GIT_AYAR[@]}" rm -rfq --quiet .
  calisma_agaci_aktar "$klon"
  git -C "$klon" "${GIT_AYAR[@]}" add -A
  git -C "$klon" "${GIT_AYAR[@]}" commit -q -m "sablon: calisma agaci"
  git -C "$klon" "${GIT_AYAR[@]}" tag "$ci"
  # shellcheck disable=SC2086
  (cd "$onc" && kos $COPIER update --defaults --vcs-ref "$ci" --data "ci_surum=$ci")
  grep -q "^_commit: $ci\$" "$onc/.copier-answers.yml" || hata "answers _commit $ci olmadı"
  if grep -rlE '^(<<<<<<<|>>>>>>>)( |$)|^={7}$' "$onc" --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.venv >/dev/null \
    || find "$onc" \( -name '*.rej' -o -name '*.orig' \) -not -path '*/node_modules/*' | grep -q .; then
    hata "onceki update çakışma işareti ya da .rej/.orig bıraktı"
  fi
  for f in $YENI_DOSYALAR; do
    if [ -e "$KOK/yigin/$YIGIN/$f" ] || [ -e "$KOK/yigin/$YIGIN/$f.jinja" ]; then
      [ -e "$onc/$f" ] || hata "onceki update yeni dosyayı getirmedi: $f"
    fi
  done
  (cd "$onc" && kos python3 scripts/check_gates.py && kos python3 scripts/mimari_denetim.py) ||
    hata "onceki update sonrası check_gates ya da mimari_denetim kırmızı"
  echo "onceki: $son -> $ci update temiz (çakışma yok, _commit $ci, yeni dosyalar geldi, kapılar yeşil)"
}

sablon_kopyasi
adim_var uret && uret
adim_var guncelle && guncelle
adim_var kur && kur
adim_var kontrol && kontrol
adim_var e2e && e2e
adim_var kir && kapi_kir
adim_var update && update_dene
adim_var update && adim_var eski && eski_cevap_dene
adim_var onceki && onceki_dene
adim "TAMAM: $YIGIN/$SEVIYE ($URUN)"
