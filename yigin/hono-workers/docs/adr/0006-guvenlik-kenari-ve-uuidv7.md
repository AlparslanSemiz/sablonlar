# 0006: Güvenlik kenarı (başlıklar, CORS, hız sınırı, yetki iskeleti) ve UUIDv7

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 1Y (kimlik biçimi), 2Y (diğerleri)

## Bağlam

Şablon açık ve kimliksizdi: güvenlik başlığı, CORS politikası, hız sınırı ve merkezi yetki fonksiyonu yoktu; kimlikler rastgele UUIDv4'tü (sıralanmaz, D1 dizininde dağınık yazar). İlk kullanıcıdan önce bu kenar katmanı hazır olmalı (MIMARI Adım 5).

## Karar

- **Güvenlik başlıkları:** `hono/secure-headers`; API olduğu için CSP `default-src 'none'; frame-ancestors 'none'`.
- **CORS:** yalnız `ALLOWED_ORIGIN` ortam değişkenindeki tek köken izin alır. Değer boşsa hiçbir köken izin almaz; `*` ve köken yansıtma yok. Değer `env.ts` içinde zod ile doğrulanır (şema+sunucu[+port], yol yok). Çerez/kimlik bilgisi (credentials) açılmaz.
- **Hız sınırı:** Workers Rate Limiting bağlaması `RATE_LIMITER` (`wrangler.jsonc` `ratelimits`, 100 istek/60 sn; ortam başına ayrı `namespace_id`). Anahtar `cf-connecting-ip`. Aşılınca 429 problem+json + `Retry-After`. Bağlama yoksa: `development`/`test`'te istek geçer ve uyarı loglanır; `staging`/`production`'da 503 problem (kapalı-başarısız). Sınırlar kaba bir tavandır, kesin sayaç değildir (Cloudflare belgesi: yerel, eventually-consistent).
- **Yetki:** `src/shared/authorize.ts`, saf ve varsayılan olarak reddeden tek fonksiyon (`Result` döner). Politika (eylem → roller) çağıranın verdiği veridir; kimlik doğrulama ürüne aittir.
- **Kimlik biçimi:** UUIDv7 (`src/shared/ids.ts`), bağımlılıksız; saat ve rastgele kaynağı enjekte edilir. Aynı ms içinde sıra garantisi yoktur; sayfalama sıralaması `(created_at, id)` çiftine dayanmalıdır.
- **Ortamlar:** `wrangler.jsonc` üst düzeyi yerel/test varsayılanıdır ve `ENVIRONMENT=production` gibi (kapalı) davranır; `development` yalnız `.dev.vars`'tan gelir. `staging` ve `production` blokları `vars`, `d1_databases`, `ratelimits`'i yeniden yazar (kalıtılmaz). `observability` açık.
- **Veri yeri:** D1 AB jurisdiction ile oluşturulur (README).

## Değerlendirilen seçenekler

- **Hız sınırını uygulama içinde (D1/bellek) saymak:** Yazma maliyeti ve izolatlar arası tutarsızlık; platform bağlaması daha ucuz.
- **Bağlama yokken her yerde geçirmek:** Canlıda yanlış yapılandırma sessizce korumasız kalır; reddedildi.
- **CORS için `*`:** Kimliksiz API'de bile köken kısıtı varsayılan olmalı; reddedildi.
- **UUIDv4 kalsın:** Sıralanamaz, dizin yazımı dağınık; reddedildi.
- **Yetkiyi route'larda satır içi yazmak:** Kural 5'e aykırı, denetlenemez; reddedildi.

## Sonuçlar

- \+ Güvenli varsayılanlar; yapılandırma boşsa kapalı.
- \+ Kimlikler zamana göre sıralanır.
- − Hız sınırı bağlamasının yerel davranışı Cloudflare'e bağlı; test sahte bağlamayla yapılır.
- − Üst düzey `ENVIRONMENT=production` ilk bakışta şaşırtıcı; `wrangler.jsonc` yorumunda açıklanır.

## Çıkış planı (2Y)

Hız sınırı bağlaması kalkarsa `hiz-siniri.ts` değiştirilir, `app.use` satırı aynı kalır. Kimlik sağlayıcı eklenince `authorize()` politikası ürünün rollerini taşır; imzası değişmez.
