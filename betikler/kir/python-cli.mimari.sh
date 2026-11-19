#!/usr/bin/env bash
# python-cli (urun) için mimari kuralı ve bağımlılık kapısı kırma eklentisi; gorev.py dene çağırır.
#   python-cli.mimari.sh liste [<urun>]            -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   python-cli.mimari.sh uygula <ad> <urun>        -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)
# Senaryolar: kardeş modül döngüsü (import-linter acyclic_siblings), adaptörü cli dışından import
# (protected), _gizli modülü dışarıdan import (private_modules), broken_contract_guidance silme
# (check_gates), bildirilmemiş ve geçişli bağımlılık (deptry DEP001, DEP003).
set -euo pipefail

liste() {
  echo 'mimari-dongu|uv run python -m scripts.gorev sinir|Kardes paketler dongusuz .*BROKEN'
  echo 'mimari-adaptor-importu|uv run python -m scripts.gorev sinir|Adaptorler yalniz cli baglama noktasindan import edilir .*BROKEN'
  echo 'mimari-ozel-modul|uv run python -m scripts.gorev sinir|Ozel moduller yalniz kendi paketinden import edilir .*BROKEN'
  echo 'mimari-rehber-silme|uv run python -m scripts.gorev kapi|KAPI UYUMU KIRMIZI'
  echo 'bagimlilik-eksik|uv run python -m scripts.gorev bagimlilik|DEP001.* .numpy. imported but missing'
  echo 'bagimlilik-gecisli|uv run python -m scripts.gorev bagimlilik|DEP003.* .annotated_types. imported but it is a transitive dependency'
}

paket_dizini() {
  local urun="$1" dizin
  dizin="$(find "$urun/src" -mindepth 1 -maxdepth 1 -type d -not -name '*.egg-info' | head -n1)"
  [ -n "$dizin" ] || { echo "HATA: $urun/src altında paket yok" >&2; exit 1; }
  echo "$dizin"
}

uygula() {
  local ad="$1" urun="$2" paket adi
  paket="$(paket_dizini "$urun")"
  adi="$(basename "$paket")"
  case "$ad" in
    mimari-dongu)
      # core use_cases'i import eder, use_cases zaten core'u eder: kardeşler arasında döngü.
      printf '\nfrom %s.features.notes import use_cases as dongu_use_cases\n\nDONGU = dongu_use_cases\n' "$adi" \
        >>"$paket/features/notes/core.py"
      ;;
    mimari-adaptor-importu)
      # Aynı özellikte yeni modül adaptörü import eder: yalnız "protected" kırılır.
      printf 'from %s.features.notes import adapters\n\nKOPRU = adapters\n' "$adi" >"$paket/features/notes/kopru.py"
      ;;
    mimari-ozel-modul)
      # _gizli yalnız features.notes içinden import edilebilir; kök paketten import yasak.
      printf 'GIZLI = 1\n' >"$paket/features/notes/_gizli.py"
      printf 'from %s.features.notes import _gizli\n\nOKUNAN = _gizli\n' "$adi" >"$paket/gizli_kullanici.py"
      ;;
    mimari-rehber-silme)
      sed -i '/^broken_contract_guidance = /d' "$urun/pyproject.toml"
      ! grep -q '^broken_contract_guidance' "$urun/pyproject.toml"
      ;;
    bagimlilik-eksik)
      printf 'import numpy\n\nSAYILAR = numpy\n' >"$paket/bagimlilik_eksik.py"
      ;;
    bagimlilik-gecisli)
      # pydantic'in bağımlılığı; pyproject'te doğrudan bildirilmediği için DEP003.
      printf 'import annotated_types\n\nTIPLER = annotated_types\n' >"$paket/bagimlilik_gecisli.py"
      ;;
    *) echo "HATA: bilinmeyen senaryo: $ad" >&2; exit 1 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <urun>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: $0 liste | uygula <ad> <urun>" >&2; exit 2 ;;
esac
