# 0011: Worker tipleri, OpenAPI anlık görüntüsü ve paket boyutu bütçesi

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Üç sessiz kayma kapısız kalıyordu: (1) `wrangler.jsonc` değişir, `Env` tipi eski kalır; (2) zod şemasından üretilen `/openapi.json` bilmeden değişir, istemciler kırılır; (3) bir bağımlılık Worker paketini şişirir (Cloudflare plana göre paket boyutu sınırı koyar ve soğuk başlangıç süresi boyutla artar; sınır aşılınca deploy düşer).

## Karar

- **Worker tipleri commit'lidir:** `worker-configuration.d.ts`, `wrangler types --include-runtime=false --strict-vars=false` çıktısıdır (`npm run tipler`). `npm run kontrol` (`tipler:kontrol`) dosyayı yeniden üretir, öncekiyle karşılaştırır ve ayrışırsa `npm run tipler` önererek kırılır (git'e bağlı değildir: geçici kopya karşılaştırması; sonra eski dosyayı geri koyar). Wrangler sürümü `package-lock.json`'da sabittir, telemetri kapalıdır (`WRANGLER_SEND_METRICS=false`). `--strict-vars=false`: değişken değerleri `string` olur; böylece dosya `alan_adi` ve `ad` gibi ürüne özel değerlere bağlı değildir ve başlıktaki hash yalnız bağlama/değişken adlarına (profile: `llm` ek değişkenleri) bağlıdır; şablon bu iki durumun hash'ini yazar. `--include-runtime=false`: çalışma zamanı tipleri `@cloudflare/workers-types`'ten gelmeye devam eder.
- **OpenAPI anlık görüntüsü:** `docs/openapi.json` (anahtarlar sıralı) commit'lidir. `src/openapi.test.ts` workerd'de JSON'u içe aktarır, çalışan uygulamanın `/openapi.json` çıktısıyla derin karşılaştırır ve ayrışırsa `npm run openapi:yaz` önerir. `scripts/openapi-yaz.mjs` Node'da (tür soyma, ek bağımlılık yok) belgeyi yazar. PR'da kırıcı değişikliği `oasdiff breaking` denetler (ortak `node-kontrol.yml`, isteğe bağlı `openapi` girdisi). Bugün yalnız `createRoute` ile tanımlı uçlar belgededir; `zamanli` (düz Hono) ve `llm` (`app.post`) uçları belgede yoktur, bu yüzden dosya profile göre değişmez. Profil ucu `createRoute`'a geçince dosya o profilde değişir ve test bunu yakalar.
- **Paket boyutu:** `npm run boyut` = `scripts/worker-boyutu.mjs --sinir <worker_kb>`: `wrangler deploy --dry-run --outdir .wrangler/kuru --env production` paketinin gzip boyutu (kB = 1000 bayt) `ortak/esikler.toml` `worker_kb` bütçesini aşarsa kırmızı. Dry-run yalnız bağlar; ağ, hesap ve token gerekmez, bu yüzden `npm run kontrol` içindedir.

### Dry-run ağsız çalışıyor (kanıt)

`unshare -rn` (ağ ad alanı boş) içinde, wrangler 4.164.0, Linux:

```
$ unshare -rn npx wrangler deploy --dry-run --outdir .wrangler/kuru
Total Upload: 959.52 KiB / gzip: 165.33 KiB
Your Worker has access to the following bindings:
env.DB (urun-db)            D1 Database
env.RATE_LIMITER (100 requests/60s)   Rate Limit
...
--dry-run: exiting now.
```

Çıkış kodu 0; `.wrangler/kuru/index.js` yazıldı. `HTTPS_PROXY=http://127.0.0.1:9` ile de aynı sonuç. Bu yüzden kontrolde koşar.

## Değerlendirilen seçenekler

- **Seçilen: commit'li tip dosyası + yeniden üret-karşılaştır.** Tip her derlemede aynıdır, kayma PR'da görünür.
- **`wrangler types` yalnız yerelde çalıştır, commit'leme:** Dosya hiç depoda olmaz, CI'da da üretilmez; kayma ancak çalışma zamanında anlaşılır. Reddedildi.
- **`wrangler types --check`:** Yalnız başlıktaki hash'i karşılaştırır; gövde elle bozulursa görmez. Reddedildi (yeniden üretme daha sıkı).
- **`--strict-vars=true` (değişken değerleri literal tip):** Daha sıkı tip, ama hash `alan_adi`'na bağlıdır; şablon üretimde hash hesaplayamaz, dosya her üründe elle yeniden üretilirdi. Reddedildi.
- **OpenAPI: yalnız `oasdiff` (dosya yok):** Taban dalda dosya olmadan karşılaştırılacak şey olmaz; yerelde kayma görünmez. Dosya + test + oasdiff birlikte seçildi.
- **OpenAPI: Node'da `tsx`/`esbuild` ile yazma:** Ek bağımlılık; Node'un tür soyması ve 6 satırlık çözümleyici yeterli. Reddedildi.
- **Boyut: `size-limit` (hono):** Worker paketi bir tarayıcı paketi değildir; asıl ölçü `wrangler`'ın yüklediği paketidir. Dry-run çıktısı doğrudan ölçülür. Reddedildi.

## Sonuçlar

- \+ Tip, sözleşme ve boyut kayması kırmızı kapıdır; hepsi ağsız ve hesapsız.
- − `wrangler.jsonc` değişince `npm run tipler` ve (sözleşme değişince) `npm run openapi:yaz` elle çalıştırılır ve commit edilir.
- − `docs/openapi.json` ve `worker-configuration.d.ts` biome'dan muaftır (üretilmiş dosya).
- − Wrangler yükseltmesi başlık/gövde biçimini değiştirirse dosya yeniden üretilir; fark PR'da görünür.

## Çıkış planı (1Y)

`tipler:kontrol` ve `boyut` betiklerini `kontrol`'den çıkarmak yeterlidir; `worker-configuration.d.ts` silinirse `Env` tipini `test/env.d.ts` ve `src/env.ts` (zod) karşılar. `docs/openapi.json` silinirse `src/openapi.test.ts` de silinir.
