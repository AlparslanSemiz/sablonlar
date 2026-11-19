# iz (K37)

Bağımlılıksız iz kütüphanesi; Python 3.12 stdlib (`python/`) ve TypeScript strict (`ts/`) eş uygulamaları, aynı veri biçimi, ortak altın dosyalar `testdata/`.

## Katmanlar

1. **Adım günlüğü** (`.iz/kosular/<kosu>.jsonl`, git dışı; `IZ_DIZIN` ile taşınır). Koşu kimliği `IZ_KOSU` ya da yeni UUIDv7.
   - Python: `with iz.adim("uret", girdiler=["a.txt"]) as a: a.cikti("b.txt")`
   - TS: `await adim("uret", { girdiler: ["a.txt"] }, async (a) => { a.cikti("b.txt"); })`
   - Kayıt: `kosu, adim, ust, ad, baslangic, bitis, sure_ms, sonuc (tamam|hata), hata (sınıf), girdi/cikti [{yol, sha256}], arac_surumu (git kısa commit), nitelikler (maskeli)`.
2. **Karar defteri** `iz/defter.jsonl` (git'te, append-only). Her kayıt `onceki` (öncekinin `hash`'i; ilki 64 sıfır) ve `hash` taşır; `hash` = sha256(kanonik JSON: anahtarlar sıralı, boşluksuz, ASCII dışı olduğu gibi). `ekle(tur, ozne, karar, gerekce, kim, anahtar)` aynı `anahtar`'ı reddeder; `dogrula` ilk bozuk satırı numarasıyla bildirir (`satır 2: özet uyuşmuyor`).
   - Kural: deterministik makine sonuçları (test, lint, derleme çıktısı) deftere yazılmaz; onlar adım günlüğündedir. Deftere yalnız insan/ajan kararı, istisna ve gerekçe girer.
3. **Köken kartı**: `python -m iz koken <dosya> [--bicim json|md]`; dosyanın sha256'sından üreten adımı ve girdilerini geriye ağaç olarak verir (Python tarafında).

Maskeleme: adım niteliklerinde `token/secret/password/sifre/şifre/parola/api_key/private_key/anahtar` içeren alan adlarının değeri, ve her metindeki e-posta/telefon değerleri `***` olur. Defter maskelenmez; deftere sır yazma.

## CLI

```
python -m iz kontrol --kosu <id> --gerekli a,b     # eksik adım varsa çıkış 1
python -m iz defter-dogrula [iz/defter.jsonl]       # bozuksa çıkış 1
```

## OpenTelemetry eşlemesi

| iz | OTel |
|---|---|
| `kosu` (UUID, tireler atılmış 32 hex) | `trace_id` |
| `adim` (16 hex) | `span_id` |
| `ust` | `parent_span_id` |
| `ad` / `baslangic` / `bitis` | span name / start / end |
| `sonuc`, `hata` | status (OK/ERROR), `exception.type` |
| `nitelikler`, `girdi`, `cikti`, `arac_surumu` | attributes |

## Test

```
cd python && python -m pytest
cd ts && npm install && npx vitest run && npx tsc --noEmit
```

Çapraz doğrulama: `testdata/defter_altin.jsonl` Python ile üretildi; iki dil de `defter_girdi.json`'dan bayt bayt aynısını üretir ve doğrular. Bozuk örnek `defter_bozuk.jsonl`, beklenen çıktı `defter_bozuk.beklenen`.

Kapsam notu: TS tarafında köken ve CLI yok (adım günlüğü, defter, maskeleme var).
