#!/usr/bin/env bash
# python-cli `llm` profili için kapı kırma senaryoları (kir eklentisi); gorev.py dene çağırır.
#   python-cli.llm.sh liste <urun>        -> profil seçili değilse boş; seçiliyse ad|kapı komutu|regex satırları
#   python-cli.llm.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)
# Senaryolar: bütçe kesicinin istek tavanı denetimi kapatılır (uv run python -m scripts.gorev test), çekirdeğe yasak import (uv run python -m scripts.gorev sinir),
# eval setinin beklenenleri bozulur (uv run python -m scripts.gorev eval, eşik altı).
set -euo pipefail

profil_secili() {
  local cevap="$1/.copier-answers.yml"
  [ -f "$cevap" ] || return 1
  awk -v p="$2" '
    /^profiller: *\[/ { if ($0 ~ "[[ ,]" p "[],]") bulundu = 1; blok = 0; next }
    /^profiller:/ { blok = 1; next }
    /^[^- ]/ { blok = 0 }
    blok && $0 == "- " p { bulundu = 1 }
    END { exit !bulundu }' "$cevap"
}

liste() {
  profil_secili "${1:-.}" llm || return 0
  echo 'llm-butce-kesici|uv run python -m scripts.gorev test|FAILED tests/unit/test_llm_.*butce'
  echo 'llm-yasak-import|uv run python -m scripts.gorev sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1'
  echo 'llm-eval-esik|uv run python -m scripts.gorev eval|LLM EVAL KIRMIZI: dogruluk %[0-9]+ < esik %[0-9]+'
}

uygula() {
  local ad="$1" urun="$2" paket cekirdek
  paket="$(find "$urun/src" -mindepth 1 -maxdepth 1 -type d -not -name '*.egg-info' | head -n1)"
  cekirdek="$paket/features/llm/core.py"
  case "$ad" in
    llm-butce-kesici)
      # İstek tavanı denetimi devre dışı: kesici artık sayacı yok sayar.
      sed -i 's/^    if kullanim.istek >= butce.istek_gunluk:$/    if False and kullanim.istek >= butce.istek_gunluk:/' "$cekirdek"
      grep -q 'if False and kullanim.istek' "$cekirdek"
      ;;
    llm-yasak-import)
      printf '\nimport urllib.request\n' >>"$cekirdek"
      ;;
    llm-eval-esik)
      # Beklenen kelimeler metinde olmayanlarla değişir: doğruluk %0.
      sed -i 's/"beklenen": \[[^]]*\]/"beklenen": ["bulunmayan-kelime"]/' "$urun/evals/llm/ozet.jsonl"
      grep -q 'bulunmayan-kelime' "$urun/evals/llm/ozet.jsonl"
      ;;
    *) echo "HATA: bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
}

case "${1:-}" in
  liste) liste "${2:-.}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <urun>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: $0 liste [<urun>] | uygula <ad> <urun>" >&2; exit 2 ;;
esac
