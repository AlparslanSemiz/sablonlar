#!/usr/bin/env bash
# astro-site Worker kapılarını (güvenlik başlıkları/CSP ve iletişim ucu) bilerek kırar (uret-ve-dene.sh çağırır).
#   astro-site.worker.sh liste <urun>        -> astro-site ürünlerinde ad|komut|regex satırları, aksi halde boş
#   astro-site.worker.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: CSP frame-ancestors silinmesi, CSP'ye unsafe-inline eklenmesi, Set-Cookie'nin atılmaması,
# honeypot, hız sınırı ve Turnstile denetiminin kaldırılması (hepsi test kırmızısı).
set -euo pipefail

secili() {
  [ -f "$1/.copier-answers.yml" ] && grep -Eq '^yigin: astro-site$' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
worker-csp-frame-ancestors|npm run test|frame-ancestors 'none'
worker-csp-unsafe-inline|npm run test|satır içi script/stil ve eval yok
worker-set-cookie-atilmiyor|npm run test|Set-Cookie başlığı atılır
worker-honeypot-kaldir|npm run test|honeypot doluysa bot sayılır
worker-hiz-siniri-kaldir|npm run test|hız sınırı aşıldıysa
worker-turnstile-kaldir|npm run test|Turnstile geçersizse e-posta gönderilmez
L
}

uygula() {
  local ad="$1" urun="$2" guvenlik="$2/worker/guvenlik.ts" cekirdek="$2/worker/core/iletisim.ts"
  case "$ad" in
    worker-csp-frame-ancestors) sed -i "/\"frame-ancestors 'none'\",/d" "$guvenlik" ;;
    worker-csp-unsafe-inline) sed -i "s|\`script-src 'self' |\`script-src 'unsafe-inline' 'self' |" "$guvenlik" ;;
    worker-set-cookie-atilmiyor) sed -i '/headers.delete("set-cookie")/d' "$guvenlik" ;;
    worker-honeypot-kaldir) sed -i '/return { tur: "honeypot", dil };/d' "$cekirdek" ;;
    worker-hiz-siniri-kaldir) sed -i '/return { durum: "cok-fazla" };/d' "$cekirdek" ;;
    worker-turnstile-kaldir) sed -i '/if (!gecerli) return { durum: "dogrulama-hatasi" };/d' "$cekirdek" ;;
    *) echo "bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
  [ -n "$(git -C "$urun" status --porcelain 2>/dev/null)" ] || { echo "bozma uygulanmadı: $ad" >&2; exit 1; }
}

case "${1:-}" in
  liste) liste "${2:-}" ;;
  uygula) uygula "${2:?ad}" "${3:?urun}" ;;
  *) echo "kullanım: $0 liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
