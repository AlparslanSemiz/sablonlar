#!/usr/bin/env bash
# python-cli `belge` profili için kapı kırma senaryoları (kir eklentisi); gorev.py dene çağırır.
#   python-cli.belge.sh liste <urun>        -> profil seçili değilse boş; seçiliyse ad|kapı komutu|regex satırları
#   python-cli.belge.sh uygula <ad> <urun>  -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)
# Senaryolar: altın dosya (Typst çıktısı) bozulur (uv run python -m scripts.gorev test), çekirdeğe yasak import (uv run python -m scripts.gorev sinir),
# kayıt doğrulaması gevşetilir (uv run python -m scripts.gorev test): geçersiz tarih artık kabul edilir.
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
  profil_secili "${1:-.}" belge || return 0
  echo 'belge-altin-test|uv run python -m scripts.gorev test|FAILED tests/unit/test_belge_core.py::test_baski_kaynagi_altin'
  echo 'belge-yasak-import|uv run python -m scripts.gorev sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1'
  echo 'belge-gevsek-dogrulama|uv run python -m scripts.gorev test|FAILED tests/unit/test_belge_core.py::test_kayit_coz_gecersiz_kaydi'
}

uygula() {
  local ad="$1" urun="$2" paket cekirdek
  paket="$(find "$urun/src" -mindepth 1 -maxdepth 1 -type d -not -name '*.egg-info' | head -n1)"
  cekirdek="$paket/features/belge/core.py"
  case "$ad" in
    belge-altin-test)
      # Altın dosyaya sapma: Typst çıktısı beklenenle artık aynı değil.
      printf 'SAPMA\n' >>"$urun/tests/golden/beklenen.txt"
      ;;
    belge-yasak-import)
      printf '\nimport sqlite3\n' >>"$cekirdek"
      ;;
    belge-gevsek-dogrulama)
      # Tarih doğrulaması kapatılır: geçersiz tarih sessizce kabul edilir.
      sed -i 's/^        return date.fromisoformat(deger).isoformat()$/        return deger/' "$cekirdek"
      grep -q '^        return deger$' "$cekirdek"
      ;;
    *) echo "HATA: bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
}

case "${1:-}" in
  liste) liste "${2:-.}" ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <urun>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: $0 liste [<urun>] | uygula <ad> <urun>" >&2; exit 2 ;;
esac
