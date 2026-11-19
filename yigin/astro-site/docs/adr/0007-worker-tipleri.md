# 0007: Worker tipleri commit'lidir, `wrangler deploy --dry-run` kontroldedir

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

`wrangler.jsonc` değiştiğinde (yeni bağlama, değişken, D1) kod ve ortam sessizce ayrışabilir: bağlama adı yazım hatası canlıda patlar. Ayrıca deploy'a hiç gitmeden yapılandırma ve paketin geçerli olduğunu görmek isteriz.

## Karar

- **`worker-configuration.d.ts` commit'lidir:** `wrangler types --include-runtime=false --strict-vars=false` çıktısıdır (`npm run tipler`). `npm run kontrol` (`tipler:kontrol`) dosyayı yeniden üretir, öncekiyle karşılaştırır ve ayrışırsa `npm run tipler` önererek kırılır (git gerektirmez: geçici kopya karşılaştırması; sonra eski dosyayı geri koyar). Wrangler sürümü `package-lock.json`'da sabittir; telemetri kapalıdır (`WRANGLER_SEND_METRICS=false`). `--strict-vars=false`: değişken değerleri `string` olur; dosya `ad`, `alan_adi`, `ana_dil` gibi ürüne özel değerlere bağlı olmaz ve başlıktaki hash yalnız bağlama adlarına (`waitlist` modülü `DB` ekler) bağlıdır; şablon bu iki durumun hash'ini yazar.
- **TypeScript derlemesine katılmaz** (`tsconfig.json` `exclude`): elle yazılmış `worker/env.ts` asıl tiptir (secret'lar, isteğe bağlı modül bağlamaları ve `ENVIRONMENT?` orada); üretilen dosya `NodeJS.ProcessEnv`'i zorunlu anahtarlarla (`ENVIRONMENT`, `ALAN_ADI`, `ANA_DIL`) genişletir ve `src/lib/git-tarih.test.ts`'te derleme hatası verir (denendi), ayrıca `Cloudflare.Env`'i `worker/env.ts` ile ikinci kez tanımlar. Dosyanın işi kayma denetimidir: `wrangler.jsonc` bağlamaları değişince fark PR'da görünür ve `worker/env.ts` gözden geçirilir.
- **`wrangler deploy --dry-run --outdir .wrangler/kuru` kontroldedir** (`npm run kuru`, derlemeden sonra): yapılandırma, giriş noktası, bağlamalar ve varlık dizini doğrulanır; hesap, token ve ağ gerekmez.

### Dry-run ağsız çalışıyor (kanıt)

`npm run build` sonrası `unshare -rn` (ağ ad alanı boş) içinde, wrangler 4.165.0, Linux:

```
$ unshare -rn npx wrangler deploy --dry-run --outdir .wrangler/kuru
Read 52 files from the assets directory dist
Total Upload: 17.38 KiB / gzip: 5.32 KiB
env.CONTACT_EMAIL (unrestricted)    Send Email
env.HIZ_SINIRI (5 requests/60s)     Rate Limit
env.ASSETS                          Assets
...
--dry-run: exiting now.
```

Çıkış kodu 0; `.wrangler/kuru/index.js` yazıldı. Bu yüzden kontrolde koşar.

## Değerlendirilen seçenekler

- **Seçilen: commit'li tip dosyası + yeniden üret-karşılaştır, dry-run kontrolde.** Kayma PR'da ve kontrolde görünür.
- **Üretilen tipleri derlemeye katıp `worker/env.ts`'i silmek:** Tek kaynak olur ama secret'lar ve isteğe bağlı modül bağlamaları wrangler yapılandırmasında yoktur; elle tipler yine gerekir ve modül kapıları (`waitlist` yokken `DB` yok) genişler. Reddedildi.
- **`wrangler types --check`:** Yalnız başlıktaki hash'i karşılaştırır; gövde elle bozulursa görmez. Reddedildi.
- **Dry-run'ı yalnız deploy işinde çalıştırmak:** Hata PR'da değil canlıya giderken görünür. Reddedildi.
- **Tipleri commit'lememek:** Kayma ancak çalışma zamanında anlaşılır. Reddedildi.

## Sonuçlar

- \+ `wrangler.jsonc` kayması ve geçersiz Worker yapılandırması kontrolde kırmızıdır; hepsi ağsız.
- − `wrangler.jsonc` değişince `npm run tipler` ve commit elle gerekir.
- − Üretilen dosya derlemeye katılmadığı için `worker/env.ts` ile tutarlılığı insan gözüyle denetlenir.
- − Wrangler yükseltmesi başlık/gövde biçimini değiştirirse dosya yeniden üretilir; fark PR'da görünür.

## Çıkış planı (1Y)

`tipler:kontrol` ve `kuru` betiklerini `kontrol`'den çıkarıp `worker-configuration.d.ts`'i silmek yeterlidir; çalışma zamanı davranışı etkilenmez (`worker/env.ts` dosyası değişmez).
