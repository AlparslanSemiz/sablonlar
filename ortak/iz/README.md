# iz (K37)

Bağımlılıksız iz kütüphanesi; Python 3.12 stdlib (`python/`) ve TypeScript strict (`ts/`) eş uygulamaları, aynı veri biçimi, ortak altın dosyalar `testdata/`.

## Katmanlar

1. **Adım günlüğü** (`.iz/kosular/<kosu>.jsonl`, git dışı; `IZ_DIZIN` ile taşınır). Koşu kimliği `IZ_KOSU` ya da yeni UUIDv7.
   - Python: `with iz.adim("uret", girdiler=["a.txt"]) as a: a.cikti("b.txt")`
   - TS: `await adim("uret", { girdiler: ["a.txt"] }, async (a) => { a.cikti("b.txt"); })`
   - Kayıt: `kosu, adim, ust, ad, baslangic, bitis, sure_ms, sonuc (tamam|hata), hata (sınıf), girdi/cikti [{yol, sha256}], arac_surumu (git kısa commit), nitelikler (maskeli)`.
2. **Karar defteri** `iz/defter.jsonl` (git'te, append-only). Her kayıt `onceki` (öncekinin `hash`'i; ilki 64 sıfır) ve `hash` taşır; `hash` = sha256(kanonik JSON: anahtarlar sıralı, boşluksuz, ASCII dışı olduğu gibi). `ekle(tur, ozne, karar, gerekce, kim, anahtar)` aynı `anahtar`'ı reddeder; `dogrula` ilk bozuk satırı numarasıyla bildirir (`satır 2: özet uyuşmuyor`).
   - Eşzamanlılık: okuma+ekleme tek parça kilit altında. Python defter dosyasının kendisinde (`fcntl.flock`, Windows'ta `msvcrt`); TS `${yol}.kilit` dosyası (`O_EXCL`), dolu ise 10-50 ms aralıkla bekler, 10 sn sonra `DefterHatasi`, mtime'ı 30 sn'den eski kilit bayat sayılıp silinir, `finally`'de bırakılır. Ürünler tek dilli olduğundan Python ve TS yazarları birbirini dışlamaz (karışık dilli eşzamanlı yazma desteklenmez).
   - Kural: deterministik makine sonuçları (test, lint, derleme çıktısı) deftere yazılmaz; onlar adım günlüğündedir. Deftere yalnız insan/ajan kararı, istisna ve gerekçe girer.
3. **Köken kartı**: `python -m iz koken <dosya> [--bicim json|md]`; dosyanın sha256'sından üreten adımı ve girdilerini geriye ağaç olarak verir (Python tarafında).

Maskeleme: adım niteliklerinde `token/secret/password/sifre/şifre/parola/api_key/private_key/anahtar` içeren alan adlarının değeri, ve her metindeki e-posta/telefon değerleri `***` olur. Defter maskelenmez; deftere sır yazma.

## CLI

```
python -m iz [--kok .iz] kontrol --kosu <id> --gerekli a,b     # eksik adım varsa çıkış 1
python -m iz defter-dogrula [iz/defter.jsonl]                   # bozuksa çıkış 1
node ts/src/cli.ts [--kok .iz] kontrol --kosu <id> --gerekli a,b   # aynı çıktı ve çıkış kodları (Node 24, derleme yok)
node ts/src/cli.ts defter-dogrula [iz/defter.jsonl]
```

`koken` yalnız Python CLI'sındadır.

## Kapı koşucusu

`kapilari_kos(kapilar, kos, kosu=None, kok=None, nitelikler=None) -> int` (Python) ve `await kapilariKos(kapilar, { kos, kosu?, kok?, nitelikler?, yaz? })` (TS): her kapı `{...nitelikler, kapi}` ile bir adım olarak günlüklenir; kapı sıfır dışı kod dönerse `KapiHatasi` (`kod`) ile adım `hata` yazılır, koşu durur ve o kod döner. Hepsi geçince eksik adım kontrolü (Python: `python -m iz kontrol` alt süreci; TS: `eksikAdimlar`); eksik varsa `iz kontrol: eksik adım: ...` ve 1. Koşu kimliği `kosu`, yoksa `IZ_KOSU`, yoksa UUIDv7; koşu süresince `IZ_KOSU` ortamda ayarlıdır (alt süreçler devralır), sonra eski değeri geri gelir.

TS kaynakları Node 24 tür soyma ile doğrudan çalışır: göreli içe aktarmalar `.ts` uzantılıdır; enum, namespace, parametre özelliği yok.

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
cd python && uvx --from pytest==9.1.1 pytest -q
cd ts && npm ci --ignore-scripts && npx vitest run && npx tsc --noEmit
```

Çapraz doğrulama: `testdata/defter_altin.jsonl` Python ile üretildi; iki dil de `defter_girdi.json`'dan bayt bayt aynısını üretir ve doğrular. Bozuk örnek `defter_bozuk.jsonl`, beklenen çıktı `defter_bozuk.beklenen`.

Kapsam notu: TS tarafında köken yok (adım günlüğü, defter, maskeleme, kontrol, CLI, kapı var). Python paketi pyright strict altında 0 hata verir.
