#!/usr/bin/env bash
# astro-site modül kapılarını (blog, waitlist) bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   astro-site.moduller.sh liste <urun>        -> seçili modüllerin ad|komut|regex satırları; modül yoksa boş
#   astro-site.moduller.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: blog RSS sıralaması ve içerik şeması; waitlist Turnstile, çift onay, silme, süreli temizlik ve
# D1 AB jurisdiction'ı. (alt-alan yalnız wrangler route'udur; kapı gerektiren kod yok.)
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] &&
    awk -v m="$2" '/^moduller:/ {f=1; next} /^[A-Za-z_]/ {f=0} f && $0 ~ "^ *- " m "$" {b=1} END {exit !b}' "$1/.copier-answers.yml"
}

liste() {
  local urun="${1:?kullanım: liste <urun>}"
  if secili "$urun" blog; then
    cat <<'L'
blog-rss-siralama|npm run test|öğeler yeniden eskiye sıralanır
blog-baslik-uzun|npm run build|does not match collection schema
L
  fi
  if secili "$urun" waitlist; then
    cat <<'L'
bekleme-turnstile|npm run test|Turnstile: geçersiz, belirteçsiz, ulaşılamaz
bekleme-cift-onay|npm run test|yeni kayıt onay bekler
bekleme-silme|npm run test|çıkış bağlantısı kaydı
bekleme-temizlik-suresi|npm run test|sınırı şimdi - ONAY_SURESI_MS olarak verir
bekleme-jurisdiction|npm run test|veritabanı AB jurisdiction'ında
L
  fi
}

uygula() {
  local ad="$1" urun="$2" bekleme="$2/worker/bekleme"
  case "$ad" in
    blog-rss-siralama) sed -i 's/b.tarih.getTime() - a.tarih.getTime()/a.tarih.getTime() - b.tarih.getTime()/' "$urun/src/lib/rss.ts" ;;
    blog-baslik-uzun)
      sed -i 's/^baslik: .*/baslik: Bu başlık içerik şemasının izin verdiği en büyük uzunluğu rahatça aşıyor/' \
        "$urun/src/content/blog/tr/ilk-yazi.md" ;;
    bekleme-turnstile) sed -i '/if (!gecerli) return "dogrulama-hatasi";/d' "$bekleme/core.ts" ;;
    bekleme-cift-onay) sed -i 's/durum: "onay-bekliyor",/durum: "onayli",/' "$bekleme/core.ts" ;;
    bekleme-silme) sed -i 's/await depo.sil(belirtec)/await depo.onayla(belirtec)/' "$bekleme/core.ts" ;;
    bekleme-temizlik-suresi) sed -i 's/simdi - ONAY_SURESI_MS/simdi/' "$bekleme/temizlik.ts" ;;
    bekleme-jurisdiction) sed -i '/"jurisdiction": "eu",/d' "$urun/wrangler.jsonc" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
