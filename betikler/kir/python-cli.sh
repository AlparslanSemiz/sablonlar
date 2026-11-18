#!/usr/bin/env bash
# python-cli (urun) için kapı kırma senaryoları; uret-ve-dene.sh çağırır.
#   python-cli.sh liste                  -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   python-cli.sh uygula <ad> <urun>     -> bozmayı üründe uygular (geri alma uret-ve-dene.sh'ın işi)
# Senaryolar: core'a yasak import (sinir), aşırı karmaşık fonksiyon (lint, C901), 0 taranan dosya (sinir).
set -euo pipefail

# shellcheck disable=SC2016  # $PWD kapı komutu çalışırken genişlesin diye tek tırnak
SAHTE_PATH='PATH="$PWD/.kir-sahte:$PWD/.venv/bin:$PATH" .venv/bin/python scripts/sinir.py'

liste() {
  echo 'yasak-import|make sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1'
  echo 'karmasiklik|make lint|complex-structure.*too complex|C901'
  # Gerçek import-linter 0 dosyayı hiç raporlamaz; çıktısı "Analyzed 0 files" olan bir araç taklit edilir.
  echo "sifir-modul|$SAHTE_PATH|SINIR KAPISI KIRMIZI: taranan dosya sayisi 0"
}

paket_dizini() {
  local urun="$1" dizin
  dizin="$(find "$urun/src" -mindepth 1 -maxdepth 1 -type d -not -name '*.egg-info' | head -n1)"
  [ -n "$dizin" ] || { echo "HATA: $urun/src altında paket yok" >&2; exit 1; }
  echo "$dizin"
}

uygula() {
  local ad="$1" urun="$2" paket
  paket="$(paket_dizini "$urun")"
  case "$ad" in
    yasak-import)
      # Çekirdek sqlite3 import eder: "forbidden" sözleşmesi kırılmalı.
      printf '\nimport sqlite3\n' >>"$paket/features/notes/core.py"
      ;;
    karmasiklik)
      {
        printf '\n\ndef asiri_karmasik(x: int) -> int:\n'
        for i in $(seq 1 12); do printf '    if x == %s:\n        return %s\n' "$i" "$i"; done
        printf '    return 0\n'
      } >>"$paket/features/notes/use_cases.py"
      ;;
    sifir-modul)
      mkdir -p "$urun/.kir-sahte"
      printf '#!/usr/bin/env bash\necho "Analyzed 0 files, 0 dependencies."\necho "Contracts: 0 kept, 0 broken."\n' >"$urun/.kir-sahte/lint-imports"
      chmod +x "$urun/.kir-sahte/lint-imports"
      ;;
    *) echo "HATA: bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <urun>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: $0 liste | uygula <ad> <urun>" >&2; exit 2 ;;
esac
