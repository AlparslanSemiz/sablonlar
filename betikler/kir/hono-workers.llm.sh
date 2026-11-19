#!/usr/bin/env bash
# hono-workers llm profilinin kapılarını bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   hono-workers.llm.sh liste <urun>        -> profil seçili değilse boş; seçiliyse ad|komut|regex satırları
#   hono-workers.llm.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: bütçe kesicinin kaldırılması (test), eval setinin bozulması (eval eşiği), çıktı şemasının
# gevşetilmesi (test), core'dan sağlayıcı/ağ adaptörü import'u (sinir).
set -euo pipefail

PROFIL=llm
secili() {
  [ -f "$1/.copier-answers.yml" ] &&
    awk -v p="$PROFIL" '/^profiller:/ {f=1; next} /^[A-Za-z_]/ {f=0} f && $0 ~ "^ *- " p "$" {b=1} END {exit !b}' "$1/.copier-answers.yml"
}

liste() {
  secili "${1:?kullanım: liste <urun>}" || return 0
  cat <<'L'
llm-butce-kesici|npm run test|bütçe kesici: günlük istek tavanı dolunca sağlayıcıya gidilmez
llm-eval-esigi|npm run eval|LLM eval doğruluğu %[0-9]+ < eşik %[0-9]+
llm-sema|npm run test|şemaya uymayan çıktı reddedilir
llm-core-ag|npm run sinir|cekirdek-ag-adaptorlerini-import-etmez
L
}

uygula() {
  local ad="$1" urun="$2" dizin="$2/src/features/llm"
  [ -d "$dizin" ] || { echo "llm dizini yok: $dizin" >&2; exit 1; }
  case "$ad" in
    llm-butce-kesici)
      # Rezervasyon reddi yok sayılır: tavan aşılsa da sağlayıcıya gidilir.
      grep -q 'if (!ayrildi) return err(' "$dizin/use-cases.ts"
      sed -i 's/if (!ayrildi) return err(/if (false) return err(/' "$dizin/use-cases.ts" ;;
    llm-eval-esigi)
      # Beklenen etiketler imkânsız yapılır: doğruluk %0'a düşer.
      python3 - "$urun/evals/ozet.jsonl" <<'PY'
import json
import sys

yol = sys.argv[1]
satirlar = [json.loads(s) for s in open(yol, encoding="utf-8") if s.strip()]
for k in satirlar:
    k["beklenen"]["etiketler"] = ["olmayan-etiket"]
with open(yol, "w", encoding="utf-8") as f:
    for k in satirlar:
        f.write(json.dumps(k, ensure_ascii=False) + "\n")
PY
      ;;
    llm-sema)
      # Şema her şeyi kabul eder: bozuk çıktı geçer.
      grep -q 'ozetSemasi.safeParse(ham)' "$dizin/sema.ts"
      sed -i 's/ozetSemasi.safeParse(ham)/z.any().safeParse(ham)/' "$dizin/sema.ts" ;;
    llm-core-ag) sed -i '1i import "./saglayici-http";' "$dizin/core.ts" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) shift; liste "${1:-}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: hono-workers.llm.sh liste <urun> | uygula <ad> <urun>" >&2; exit 2 ;;
esac
