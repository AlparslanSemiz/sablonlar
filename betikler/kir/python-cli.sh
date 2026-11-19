#!/usr/bin/env bash
# python-cli (urun) için kapı kırma senaryoları; gorev.py dene çağırır.
#   python-cli.sh liste                  -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   python-cli.sh uygula <ad> <urun>     -> bozmayı üründe uygular (geri alma gorev.py dene'ın işi)
# Senaryolar: core'a yasak import (sinir), bilişsel karmaşıklık 16 (complexipy), 0 taranan dosya (sinir),
# 5 parametre (ruff PLR0913), 51 satırlık fonksiyon ve 301 satırlık dosya (scripts/uzunluk.py),
# 4 iç içe blok (ruff PLR1702), kopya blok (jscpd), eşiğin 500 yapılması (pyproject; check_gates),
# yeni noqa (check_gates tabanı), MIMARI.md'de {{ (mimari_denetim).
set -euo pipefail

# shellcheck disable=SC2016  # $PWD kapı komutu çalışırken genişlesin diye tek tırnak
SAHTE_PATH='PATH="$PWD/.kir-sahte:$PWD/.venv/bin:$PATH" .venv/bin/python scripts/sinir.py'

liste() {
  echo 'yasak-import|uv run python -m scripts.gorev sinir|SINIR KAPISI KIRMIZI: lint-imports cikis kodu 1'
  echo 'karmasiklik|uv run python -m scripts.gorev karmasiklik|asiri_karmasik +16 .*FAILED'
  echo 'cok-parametre|uv run python -m scripts.gorev lint|too-many-arguments: Too many arguments.*\(5 > 4\)'
  echo 'uzun-fonksiyon|uv run python -m scripts.gorev uzunluk|UZUNLUK KAPISI KIRMIZI: .*uzun_fonksiyon\(\) 51 satir'
  echo 'uzun-dosya|uv run python -m scripts.gorev uzunluk|UZUNLUK KAPISI KIRMIZI: .*dosya 301 satir'
  echo 'ic-ice-blok|uv run python -m scripts.gorev lint|too-many-nested-blocks: Too many nested blocks'
  echo 'kopya-blok|uv run python -m scripts.gorev kopya|Found [1-9][0-9]* clones'
  echo 'esik-500|uv run python -m scripts.gorev kapi|KAPI UYUMU KIRMIZI'
  echo 'yeni-bastirma|uv run python -m scripts.gorev kapi|noqa bastirma sayisi [0-9]+ > taban'
  echo 'mimari-yer-tutucu|python3 scripts/mimari_denetim.py|MIMARI\.md yer tutucu içeriyor'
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
        for i in $(seq 1 16); do printf '    if x == %s:\n        return %s\n' "$i" "$i"; done
        printf '    return 0\n'
      } >>"$paket/features/notes/use_cases.py"
      ;;
    cok-parametre)
      printf '\n\ndef cok_parametre(a: int, b: int, c: int, d: int, e: int) -> int:\n    return a + b + c + d + e\n' \
        >>"$paket/features/notes/use_cases.py"
      ;;
    uzun-fonksiyon)
      # def satırı dahil tam 51 satır (sınır 50); ifade sayısı ruff PLR0915'i tetiklemez, yalnız uzunluk kapısı kırılır.
      {
        printf '\n\ndef uzun_fonksiyon() -> int:\n'
        for _ in $(seq 1 49); do printf '    pass\n'; done
        printf '    return 0\n'
      } >>"$paket/features/notes/use_cases.py"
      ;;
    uzun-dosya)
      # Tam 301 satır (sınır 300).
      for i in $(seq 1 301); do printf 'UZUN_%s = %s\n' "$i" "$i"; done >"$paket/uzun_dosya.py"
      ;;
    ic-ice-blok)
      # 4 iç içe blok (sınır 3): for > if > while > try.
      cat >>"$paket/features/notes/use_cases.py" <<'PY'


def ic_ice(items: list[int]) -> int:
    total = 0
    for item in items:
        if item > 0:
            while total < item:
                try:
                    total += 1
                except OverflowError:
                    break
    return total
PY
      ;;
    kopya-blok)
      # Aynı gövde iki dosyada: jscpd (en az 6 satır ve 60 token) kopya sayar.
      for ad_dosya in kopya_a kopya_b; do
        cat >"$paket/$ad_dosya.py" <<'PY'
def toplam_ve_ortalama(degerler: list[int]) -> tuple[int, float]:
    toplam = 0
    adet = 0
    for deger in degerler:
        toplam += deger
        adet += 1
    ortalama = toplam / adet if adet else 0.0
    ekstra = toplam * 2 + adet * 3 - len(degerler)
    return ekstra, ortalama
PY
      done
      ;;
    esik-500)
      # Eşik pyproject'te 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
      sed -i 's/^max-args = .*/max-args = 500/' "$urun/pyproject.toml"
      grep -q '^max-args = 500$' "$urun/pyproject.toml"
      ;;
    yeni-bastirma)
      printf 'KIR_BASTIRMA = 1  # noqa: E501\n' >"$paket/kir_bastirma.py"
      ;;
    mimari-yer-tutucu)
      printf '\n{{ x }}\n' >>"$urun/docs/MIMARI.md"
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
