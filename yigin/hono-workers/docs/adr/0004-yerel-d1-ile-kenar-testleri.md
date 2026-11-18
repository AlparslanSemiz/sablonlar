# 0004: Kenar testleri gerçek yerel D1 ile (vitest + Workers eklentisi)

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Veritabanını mock'layan entegrasyon testi sayılmaz (kod-kalitesi §5). SQL hataları, kısıtlar (UNIQUE) ve göçler ancak gerçek D1 ile yakalanır. Aynı zamanda saf çekirdek testleri hızlı kalmalı (birim test < 60 sn).

## Karar

İki Vitest projesi: `birim` (Node, saf çekirdek, sahte store) ve `kenar` (`@cloudflare/vitest-plugin` ile Workers çalışma zamanı, Miniflare yerel D1, gerçek `migrations/` her dosyadan önce uygulanır).

## Değerlendirilen seçenekler

- **Varsayılan (radar): vitest + workers havuzu.** Seçilen. Not: `@cloudflare/vitest-pool-workers` yeniden adlandırıldı, güncel paket `@cloudflare/vitest-plugin`.
- **Hepsi Node + `better-sqlite3`/D1 mock:** Hızlı ama Workers ve D1 davranışından sapar; mock yasak.
- **Hepsi Workers havuzunda:** Saf testler de yavaşlar, Stryker ile uyumsuz.

## Sonuçlar

- \+ Adaptör ve göç gerçek veritabanıyla denenir; saf testler saniyeler sürer; Stryker yalnız `birim` projesini koşar.
- − Workers havuzu ilk açılışta yavaş (~10 sn) ve Cloudflare'in test API'si hızlı değişir (Dependabot PR'larıyla izlenir).

## Çıkış planı (2Y)

Test dosyaları `app.request(path, init, env)` kullanır; havuz değişirse yalnız `vitest.config.ts` ve `test/` değişir.
