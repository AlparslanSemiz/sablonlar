# İlham: dinamik web / tam yığın (yığın `hono-ssr`)

Tarih: 2026-11-19. Amaç: giriş (auth), SSR, oturum, form, D1 (AB), Cloudflare Workers ücretsiz katmanı,
vitest (`@cloudflare/vitest-plugin`), Playwright e2e; ödeme yok. Sürümler `npm view` ile, depo bilgileri
GitHub REST API ile aynı gün alındı.

## Aday depolar

| Depo | Yıldız | Son push | Lisans | Ne aldık |
|---|---|---|---|---|
| [cloudflare/templates](https://github.com/cloudflare/templates) | 2179 | 2026-11-18 | MIT | Fikir: `react-router-starter-template`, `react-router-hono-fullstack-template` (RR 7.18.5, test yok, D1 yok), `saas-admin-template` (Astro + D1, test yok, ağır), `d1-template`. Kod kopyalanmadı. |
| [remix-run/react-router-templates](https://github.com/remix-run/react-router-templates) | 656 | 2026-11-17 | **Lisans dosyası yok** | Yalnız bilgi (K27): Cloudflare şablonları RR 8 geçişinde (#213, 2026-06-17) kaldırıldı. Kopya yok. |
| [TanStack/router](https://github.com/TanStack/router) (Start) | 15326 | 2026-11-19 | MIT | Fikir: Start, `@cloudflare/vite-plugin` ile Workers'ta. Kod yok. |
| [withastro/astro](https://github.com/withastro/astro) | 64057 | 2026-11-19 | MIT | Fikir: Astro 6+ `astro dev` workerd'de; `@astrojs/cloudflare` 14 Vite 8 ister. Kod yok. |
| [better-auth/better-auth](https://github.com/better-auth/better-auth) | 30784 | 2026-11-19 | MIT | Fikir: 1.5'ten beri yerel D1 (`database: env.DB`); scrypt öntanımı (N=16384, r=16). Kod yok. |
| [zpg6/better-auth-cloudflare](https://github.com/zpg6/better-auth-cloudflare) | 601 | 2026-10-12 | MIT | Fikir: `d1Native` modu, Hono örneği. Kod yok. |
| [lucia-auth/lucia](https://github.com/lucia-auth/lucia) ([lucia-auth.com](https://lucia-auth.com)) | 10444 | 2026-08-08 | MIT | **Desen** (kod değil): belirteç yalnız çerezde, veritabanında SHA-256 özeti, kayan süre (ömrün yarısında yenile). Kendi kodumuzla yazıldı. |
| [drizzle-team/drizzle-orm](https://github.com/drizzle-team/drizzle-orm) | 36312 | 2026-11-19 | Apache-2.0 | Değerlendirildi, alınmadı (düz SQL; ADR 0004). |
| [vhscom/private-landing](https://github.com/vhscom/private-landing) | 78 | 2026-05-11 | Apache-2.0 | Fikir: Workers'ta PBKDF2 + oturum referansı. Kod yok. |

NC ya da lisanssız depodan kod alınmadı; MIT/Apache depolardan da kod kopyalanmadı (yalnız desen), bu yüzden
bildirim gerekmez.

## Önemli bulgular

1. `@cloudflare/vitest-pool-workers` kullanımdan kalktı; yerine `@cloudflare/vitest-plugin` (1.8.5, vitest 4.1/5).
   ([geçiş](https://developers.cloudflare.com/workers/testing/vitest-integration/migration-guides/migrate-to-vitest-plugin/))
2. React Router 8.5.2; Cloudflare yolu `npm create cloudflare -- --framework=react-router` ve Vite eklentisi
   ([kılavuz](https://developers.cloudflare.com/workers/frameworks/framework-guides/react-router/)). Vitest
   eklentisiyle React Router / Vite eklentisi arasında esbuild çakışması (workers-sdk #10170) ve sanal modüllerin
   `ctx.exports`'u eksik bırakması bilinen sorun ([known issues](https://developers.cloudflare.com/workers/testing/vitest-integration/known-issues/));
   derlenmiş uygulamayı sınamanın yolu `wrangler` `createTestHarness()` ([changelog](https://developers.cloudflare.com/changelog/post/2026-07-21-integration-test-harness/)).
3. Ücretsiz katman: istek başına 10 ms CPU, günde 100 bin istek, 64 MiB sıkıştırılmamış boyut, sıkıştırılmış
   sınır yok ([limits](https://developers.cloudflare.com/workers/platform/limits/)). D1 ücretsiz: günde 5 M satır
   okuma, 100 bin yazma, 5 GB ([pricing](https://developers.cloudflare.com/d1/platform/pricing/)). AB konumu
   yalnız oluştururken `--jurisdiction eu` ([data location](https://developers.cloudflare.com/d1/configuration/data-location/)).
4. Workers PBKDF2'de en çok 100000 tekrar ([workerd #1346](https://github.com/cloudflare/workerd/issues/1346));
   yerel ölçüm ~16 ms (100k), ~89 ms (600k, OWASP). Better Auth scrypt öntanımı ~82 ms
   ([güvenlik başvurusu](https://better-auth.com/docs/reference/security); topluluk "exceeded CPU" raporları:
   [makerkit](https://makerkit.dev/docs/void-cloudflare/operations/cpu-and-database)). Bir kılavuz ücretsiz plana
   sığdırmak için özeti zayıflatmamayı öneriyor ([flaviocopes](https://flaviocopes.com/native-email-password-authentication-cloudflare-workers/)).
   Yerel workerd 100k sınırını uygulamıyor (bu depoda doğrulandı: 100001 tekrar yerelde çalıştı).

## Seçim

**Hono + `hono/jsx` SSR + kendi oturum katmanı (Lucia deseni, PBKDF2/WebCrypto) + düz SQL D1.**

Gerekçe: formlar JS'siz çalışır (PRG), derleme ve sanal modül olmadığından vitest eklentisi uygulamayı doğrudan
gerçek workerd + D1'e karşı sınar (React Router/Astro'da bu yol sorunlu), bağımlılık yalnız `hono` + `zod`
(paket ~157 kB gzip), `hono-workers` ile aynı çekirdek ve kapılar. Better Auth'un 17 bağımlılığı ve scrypt
öntanımı ücretsiz CPU'yu ~8 kat aşar; kendi katmanımız ~200 satır ve tamamı testli. Kalan risk: PBKDF2 100k
(~16 ms) giriş/kayıtta 10 ms sınırını aşabilir (ürün `RISKS.md`).

Araştırma ajanının önerisi React Router v8'di (ilerleyici `<Form>`, React); test edilebilirlik ve CPU/boyut
gerekçesiyle Hono seçildi, React gerekirse ayrı yığın olarak eklenir (ürün ADR 0002).

## Üründe nerede

- `yigin/hono-ssr/docs/adr/0002-hono-ssr-cerceve.md`, `0003-kimlik-ve-oturum.md`, `0004-duz-sql-d1-ve-kenar-testleri.md`.
- Kapı kırma: `betikler/kir/hono-ssr.py`, `hono-ssr.mimari.py`, `hono-ssr.worker.py` (ilk Python kir betikleri).
