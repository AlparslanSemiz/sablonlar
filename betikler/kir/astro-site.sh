#!/usr/bin/env bash
# astro-site ürününde kapıları bilerek kırar (uret-ve-dene.sh çağırır; yalnız urun seviyesi).
#   astro-site.sh liste                    -> her satır: ad|kapı komutu|beklenen hata çıktısı (regex)
#   astro-site.sh uygula <ad> <ürün-dizini> -> bozmayı üründe uygular (geri almayı çağıran yapar: git)
# Senaryolar: worker/core'a yasak import, worker<->src sınırı, aşırı karmaşık/uzun fonksiyon, çok
# parametre, uzun dosya, kopya blok, 0 taranan modül (sinir), kapsama düşüşü, eşiğin 500 yapılması
# (check_gates), yeni biome-ignore (taban), MIMARI.md ve site.config.json'da yer tutucu, wrangler'da
# yer tutucu olmayan account_id, gerçek e-posta deseni (mimari_denetim). Özellik/modül kapıları
# (SEO, i18n, CSP, honeypot...) ilgili pakette betik eklentisi ya da bu listeye satır olarak gelir.
set -euo pipefail

liste() {
  cat <<'L'
yasak-import-worker-core|npm run sinir|worker-core-saf
yasak-import-worker-src|npm run sinir|worker-sayfa-import-etmez
yasak-import-src-worker|npm run sinir|sayfa-worker-import-etmez
karmasiklik|npm run lint|noExcessiveCognitiveComplexity
uzun-fonksiyon|npm run lint|noExcessiveLinesPerFunction
ic-ice-blok|npm run lint|noExcessiveNestedBlocks
kopya-blok|npm run kopya|too many duplicates
cok-parametre|npm run lint|useMaxParams
uzun-dosya|npm run uzunluk|Dosya uzunluğu kapısı kırıldı
uzun-dosya-biome|npm run lint|noExcessiveLinesPerFile
sifir-modul|npm run sinir|taranan modül sayısı 0
esik-500|npm run kapi|KAPI UYUMU KIRMIZI
yeni-bastirma|npm run kapi|biome_ignore bastirma sayisi [0-9]+ > taban
mimari-yer-tutucu|python3 scripts/mimari_denetim.py|MIMARI\.md yer tutucu içeriyor
yasal-yer-tutucu|python3 scripts/mimari_denetim.py|site\.config\.json yer tutucu içeriyor
wrangler-gercek-kimlik|python3 scripts/mimari_denetim.py|account_id yer tutucu değil
gercek-eposta|python3 scripts/mimari_denetim.py|gerçek e-posta deseni
kapsama-dusuk|npm run test|does not meet
L
}

# Karmaşıklık tam 16 (eşik 15): 16 düz `if`, her biri +1.
karmasik_fonksiyon() {
  echo "export function karmasik(x: number): number {"
  echo "  let s = 0;"
  for i in $(seq 1 16); do echo "  if (x === $i) s += $i;"; done
  echo "  return s;"
  echo "}"
}

# Gövdesi tam 51 satır (Biome gövde satırlarını sayar; eşik 50): let + 49 toplama + return.
uzun_fonksiyon() {
  echo "export function uzun(): number {"
  echo "  let x = 0;"
  for i in $(seq 1 49); do echo "  x += $i;"; done
  echo "  return x;"
  echo "}"
}

# 4 iç içe if bloğu (eşik 3).
ic_ice_blok() {
  cat <<'T'
export function ic(a: number, b: number): number {
  let s = 0;
  if (a > 0) {
    if (b > 0) {
      if (a > b) {
        if (a > 5) {
          s += 1;
        }
      }
    }
  }
  return s;
}
T
}

# Aynı 8 satırlık blok iki dosyada (jscpd: en az 6 satır ve 60 token).
kopya_blok() {
  cat <<'T'
export function kopyaBlok(girdi: string): string {
  const parcalar = girdi.split(",").map((p) => p.trim());
  const temiz = parcalar.filter((p) => p.length > 0);
  const buyuk = temiz.map((p) => p.toUpperCase());
  const sirali = [...buyuk].sort((a, b) => a.localeCompare(b));
  const birlesik = sirali.join(";");
  return `[${birlesik}] (${sirali.length} öğe, ${girdi.length} karakter)`;
}
T
}

# core.ts'e çağrılmayan, dallı büyük bir fonksiyon: çekirdek kapsaması %80'in altına düşer.
kapsanmayan_fonksiyon() {
  echo "export function kapsanmayan(x: number): number {"
  for i in $(seq 1 150); do echo "  if (x === $i) return $i;"; done
  echo "  return 0;"
  echo "}"
}

uygula() {
  local ad="$1" urun="$2" cekirdek="$2/worker/core/yanit.ts" kir="$2/worker/core/kir.ts"
  [ -f "$cekirdek" ] || { echo "yanit.ts yok: $cekirdek" >&2; exit 1; }
  case "$ad" in
    yasak-import-worker-core) sed -i '1i import "astro";' "$cekirdek" ;;
    yasak-import-worker-src)
      echo 'export const kirSayfa = 1;' >"$urun/src/kir.ts"
      sed -i '1i import "../src/kir";' "$urun/worker/index.ts" ;;
    yasak-import-src-worker)
      echo 'import "../worker/core/yanit";' >"$urun/src/kir.ts" ;;
    karmasiklik) karmasik_fonksiyon >"$kir" ;;
    uzun-fonksiyon) uzun_fonksiyon >"$kir" ;;
    ic-ice-blok) ic_ice_blok >"$kir" ;;
    kopya-blok) kopya_blok >"$kir"; kopya_blok >"${kir%.ts}-kopya.ts" ;;
    cok-parametre)
      printf 'export function cok(a: number, b: number, c: number, d: number, e: number): number {\n  return a + b + c + d + e;\n}\n' >"$kir" ;;
    uzun-dosya | uzun-dosya-biome) for i in $(seq 1 301); do echo "export const sabit$i = $i;"; done >"$kir" ;;
    esik-500)
      # Eşik biome.json overrides'ında 500'e gevşetilir: kapı uyumu (check_gates) kırmızı olmalı.
      python3 - "$urun/biome.json" <<'PY'
import json
import sys

yol = sys.argv[1]
ayar = json.load(open(yol, encoding="utf-8"))
kural = {"level": "error", "options": {"maxLines": 500}}
ayar.setdefault("overrides", []).append(
    {"includes": ["worker/**/*.ts"], "linter": {"rules": {"style": {"noExcessiveLinesPerFile": kural}}}}
)
json.dump(ayar, open(yol, "w", encoding="utf-8"), indent=2)
PY
      ;;
    yeni-bastirma) printf '// biome-ignore lint/style/noNonNullAssertion: kir senaryosu\nexport const kirBastirma = 1;\n' >"$kir" ;;
    mimari-yer-tutucu) printf '\n{{ x }}\n' >>"$urun/docs/MIMARI.md" ;;
    yasal-yer-tutucu)
      # yasal.sorumlu yer tutucuya döner (kullanıcı doldurmayı unutmuş gibi)
      python3 - "$urun/site.config.json" <<'PY'
import json
import sys

yol = sys.argv[1]
ayar = json.load(open(yol, encoding="utf-8"))
ayar["yasal"]["sorumlu"] = "\u2039Sorumlu ki\u015fi veya firma\u203a"
json.dump(ayar, open(yol, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
PY
      ;;
    wrangler-gercek-kimlik)
      # yer tutucu olmayan (gerçek görünümlü) hesap kimliği
      sed -i 's#^  "name": #  "account_id": "0123456789abcdef0123456789abcdef",\n  "name": #' "$urun/wrangler.jsonc"
      grep -q '"account_id": "0123' "$urun/wrangler.jsonc" ;;
    gercek-eposta)
      # gerçek görünümlü e-posta (parçalı yazılır: bu betik kendisi desene takılmasın)
      printf '\nİletişim: ahmet%s%s\n' '@' 'firma.com' >>"$urun/README.md" ;;
    sifir-modul)
      # taranan yol dışarıda bırakılır: depcruise hiçbir modül taramaz ve yine de "ihlal yok" der
      sed -i 's#^  options: {#  options: {\n    exclude: { path: "^(src|worker)" },#' "$urun/.dependency-cruiser.cjs"
      grep -q 'exclude: { path: "^(src|worker)" }' "$urun/.dependency-cruiser.cjs" ;;
    kapsama-dusuk) { echo; kapsanmayan_fonksiyon; } >>"$cekirdek" ;;
    *) echo "bilinmeyen kapı: $ad" >&2; exit 2 ;;
  esac
}

case "${1:-}" in
  liste) liste ;;
  uygula) [ $# -eq 3 ] || { echo "kullanım: uygula <ad> <ürün>" >&2; exit 2; }; uygula "$2" "$3" ;;
  *) echo "kullanım: astro-site.sh liste | uygula <ad> <ürün>" >&2; exit 2 ;;
esac
