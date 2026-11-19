#!/usr/bin/env bash
# astro-site SEO, i18n ve yasal sayfa kapılarını bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   astro-site.seo.sh liste <urun>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
#   astro-site.seo.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: en/de'de eksik i18n anahtarı (tip kapısı), uzun title, noindex sayfanın sitemap'e girmesi,
# satır içi script, canonical ve x-default silinmesi (dist SEO testi).
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: astro-site$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
seo-i18n-eksik-en|npm run tip|Property 'gonder' is missing
seo-i18n-eksik-de|npm run tip|Property 'balKovasi' is missing
seo-title-uzun|npm run build && npm run test|title çok uzun
seo-noindex-sitemapte|npm run build && npm run test|noindex sayfa sitemap'te
seo-satir-ici-script|npm run build && npm run test|satır içi script
seo-canonical-yok|npm run build && npm run test|canonical yok
seo-xdefault-yok|npm run build && npm run test|hreflang x-default yok
L
}

uygula() {
  local ad="$1" urun="$2"
  case "$ad" in
    seo-i18n-eksik-en) sed -i '/^    gonder: /d' "$urun/src/i18n/en.ts" ;;
    seo-i18n-eksik-de) sed -i '/^    balKovasi: /d' "$urun/src/i18n/de.ts" ;;
    seo-title-uzun)
      sed -i '0,/seoBaslik: "Ana sayfa",/s//seoBaslik: "Ana sayfa: bu başlık arama motorlarında kesilecek kadar uzun yazılmıştır ve kapıyı kırar",/' \
        "$urun/src/i18n/tr.ts" ;;
    seo-noindex-sitemapte)
      sed -i 's/NOINDEX_SAYFALAR: readonly string\[\] = \["impressum", "datenschutz"\]/NOINDEX_SAYFALAR: readonly string[] = ["impressum"]/' \
        "$urun/src/lib/sitemap.ts" ;;
    seo-satir-ici-script)
      sed -i 's|<a class="atla" href="#icerik">|<script is:inline>window.kir = 1;</script><a class="atla" href="#icerik">|' \
        "$urun/src/layouts/Taban.astro" ;;
    seo-canonical-yok) sed -i '/rel="canonical"/d' "$urun/src/components/Seo.astro" ;;
    seo-xdefault-yok)
      sed -i 's|return \[...liste, { hreflang: "x-default", href: sayfaUrl({ kok, dil: anaDil, yol }) }\];|return liste;|' \
        "$urun/src/lib/seo.ts" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  # Bozma gerçekten uygulandı mı? (sed sessizce eşleşmeyebilir.)
  git -C "$urun" diff --quiet -- . 2>/dev/null && { echo "bozma uygulanmadı: $ad" >&2; exit 1; } || true
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
