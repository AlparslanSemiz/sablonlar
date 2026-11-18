# Mimari Karar Belgesi: {{URUN}}

Tarih: {{TARIH}} · Tür: Web uygulaması / API (şablon) · Kademe: 1 (prototip / iç araç)

> Bu belge `sablon-hono-workers` şablonundan gelir. Adım 0 ürüne göre doldurulur; diğer adımlar şablonun varsayılan kararlarını gösterir ve ürün sapınca güncellenir (sapma = ADR). Kurallar: `AGENTS.md`.

## İlkeler

- Varsayılanla başla, kanıtla sap. Sapma ADR ister.
- Tek yönlü [1Y] kapılara zaman harca; iki yönlülere [2Y] harcama.
- Önce modüler monolit; az parça, net sınırlar.
- Kurallar yazılı kalmaz, denetlenir (CI: biome, tsc, depcruise, knip, vitest).

## Adım 0: Ürün profili (ürün doldurur)

| Soru                                                    | Cevap                       | Etkilediği karar                |
| ------------------------------------------------------- | --------------------------- | ------------------------------- |
| Ürün tek cümlede ne yapıyor?                            | {{...}}                     | Modül sınırları                 |
| Ürün türü?                                              | Web uygulaması/API (şablon) | Varsayılan yığın                |
| Kullanıcı kim, ilk yıl kaç kişi?                        | {{...}}                     | Barındırma, ölçek, cache        |
| Başarı ölçüsü ve sıralı ilk 3 kalite hedefi?            | {{...}}                     | SLO, test çıtası                |
| Neler yapılmayacak?                                     | {{...}}                     | Kapsam                          |
| Web, mobil, masaüstü, hepsi? SEO gerekiyor mu?          | {{...}}                     | Arayüz, SSR                     |
| Gerçek zamanlı özellik var mı?                          | {{...}}                     | Polling / SSE / Durable Objects |
| Veri ilişkisel mi, belge mi, zaman serisi mi? Ne kadar? | {{...}}                     | Veritabanı                      |
| Uzun süren iş var mı?                                   | {{...}}                     | Kuyruk                          |
| Dosya yükleme var mı?                                   | {{...}}                     | R2                              |
| Kim giriş yapıyor, roller var mı?                       | {{...}}                     | Kimlik ve yetki                 |
| Kişisel veri var mı? (GDPR, AB/Almanya)                 | {{...}}                     | Sunucu yeri, log, silme akışı   |
| LLM kullanılıyor mu?                                    | {{...}}                     | Eval, bütçe tavanı              |
| Çevrimdışı çalışmalı mı?                                | {{...}}                     | Yerel-öncelikli tasarım         |
| Aylık bütçe?                                            | {{...}} (varsayılan 0 €)    | Ücretsiz katman                 |
| Haftalık saat ve ilk sürüme kaç hafta?                  | {{...}}                     | Hazır servis oranı              |
| Ne kadar yaşayacak?                                     | {{...}}                     | Test ve kalite çıtası           |

## Adım 1: Tek yönlü kapılar (şablon varsayılanları)

| #   | Karar [1Y]                     | Varsayılan                                    | Seçim                                  | Gerekçe                                                | ADR  |
| --- | ------------------------------ | --------------------------------------------- | -------------------------------------- | ------------------------------------------------------ | ---- |
| 1   | Amaç ve platform               | Profilden                                     | {{...}}                                |                                                        |      |
| 2   | Veri sınıflandırması, gizlilik | Kişisel veri en aza, AB'de                    | {{...}}                                | Logda kişisel veri yok (şablon)                        |      |
| 3   | Yığın ve barındırma            | TS + Hono + Cloudflare Workers                | Aynı                                   | Referans yığın                                         |      |
| 4   | Ana veri deposu                | SQLite/D1                                     | D1, düz SQL                            | ORM'siz, göç dosyası tek kaynak                        | 0001 |
| 5   | Kimlik ve yetki                | Hazır kütüphane, tek merkezi yetki fonksiyonu | `authorize()` iskeleti, varsayılan red | Şablonda kimlik doğrulama yok                          | 0005 |
| 6   | Veri modeli, kimlik biçimi     | UUID, UTC                                     | UUIDv7 (`src/shared/ids.ts`), ISO UTC  |                                                        | 0005 |
| 7   | API sözleşmesi                 | REST + OpenAPI, /v1, RFC 9457                 | Aynı                                   | Sözleşme önce                                          | 0002 |
| 8   | Kod ve varlık lisansı          | K27                                           | MIT (kod)                              |                                                        |      |
| 9   | Yedek, RPO/RTO                 | Günlük dışa aktarım, RPO 24 sa                | {{...}}                                | Ürün canlıya çıkmadan kurulur ve bir kez geri yüklenir |      |

## Adım 2: Katman tablosu (şablonun seçimi)

| Katman                                               | Seçim                                                              | Not                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------- |
| Repo                                                 | Ürün başına tek repo                                               |                                                |
| API çatısı                                           | Hono + @hono/zod-openapi                                           | ADR 0002                                       |
| Arka uç dili                                         | TypeScript strict (+ noUncheckedIndexedAccess, noImplicitOverride) | TS 6, ADR 0004                                 |
| ORM                                                  | Yok, düz SQL                                                       | ADR 0001                                       |
| Doğrulama                                            | zod, her sınırda (istek, env)                                      |                                                |
| Test                                                 | Vitest: birim (Node) + kenar (Workers, yerel D1)                   | ADR 0003                                       |
| Arayüz, UI, mobil                                    | Şablonda yok                                                       | Ürün ekler                                     |
| Cache, kuyruk, gerçek zamanlı, dosya, e-posta, ödeme | Yok                                                                | Ölçüm ya da ihtiyaç doğunca                    |
| Analitik                                             | Yok                                                                | Cloudflare Web Analytics (çerezsiz) ürün ekler |

## Adım 3: Modüller ve temiz mimari

| Modül              | Sorumluluk (tek cümle)                                                                                        | Sahip olduğu veri | Bağımlı olduğu modüller |
| ------------------ | ------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------- |
| `links` (örnek)    | Kısa bağlantıları oluşturur ve listeler.                                                                      | `links` tablosu   | `shared`                |
| `shared`           | Saf yardımcılar: Result, AppError/Problem tipi, UUIDv7/kod üretimi, `authorize()`.                            | Yok               | Yok                     |
| `platform`         | Hono ara katmanları: istek kimliği, JSON log, güvenlik başlıkları/CORS, hız sınırı, RFC 9457 hata yakalayıcı. | Yok               | `shared`, `env`         |
| {{ürün modülleri}} | {{...}}                                                                                                       | {{...}}           | {{...}}                 |

Sınır denetimi aracı: dependency-cruiser (`.dependency-cruiser.cjs`): core/use-cases ↛ hono, D1, platform, route; özellikler birbirini import etmez; döngü yok. CI'da çalışır.

## Adım 4: Kalan alanlar

| Alan                              | Durum             | Karar / gerekçe                                                                                                                      |
| --------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Güvenlik ve tehdit modeli         | Ürün doldurur     | Şablonda: girdi kenarda zod, sır yok, gitleaks, http(s) dışı adres reddi, güvenlik başlıkları, tek köken CORS, hız sınırı (ADR 0005) |
| Yapay zekâ / LLM                  | Uygulanamaz       | Şablonda LLM yok; eklenirse eval ve bütçe tavanı ADR'si                                                                              |
| Kalite hedefleri, SLO, performans | Ürün doldurur     | Adım 6                                                                                                                               |
| Erişilebilirlik ve çok dillilik   | Uygulanamaz       | Şablon yalnız API; hata `title` metinleri Türkçe, istemci kendi dilini seçer                                                         |
| Test stratejisi                   | Karar             | Çekirdekte birim + sahte store; kenarda gerçek D1; core kapsama ≥ %80, haftalık mutasyon ≥ %60                                       |
| CI/CD, ortamlar                   | Karar / ertelendi | CI aynı `kontrol` komutu; deploy kapalı (2026-11-18, ilk üründe açılır)                                                              |
| Tedarik zinciri                   | Karar             | Kilit dosyası, Dependabot haftalık gruplu, actions tam SHA ile sabit, install-script izin listesi                                    |
| Sırlar ve yapılandırma            | Karar             | `env.ts` zod doğrulaması, yalnız `.dev.vars.example`/`.env.example`, gerçek sır `wrangler secret`                                    |
| Gözlem ve işletim                 | Karar / ertelendi | İstek kimlikli JSON log, Workers observability açık (kişisel veri yok); hata takibi ve ayakta kalma kontrolü canlıdan önce           |
| Maliyet ve kota                   | Ürün doldurur     | Varsayılan 0 € (Workers/D1 ücretsiz katman)                                                                                          |
| Pipeline türü                     | Uygulanamaz       | Veri/video hattı değil                                                                                                               |
| Riskler ve sözlük                 | Karar             | `RISKS.md`, `GLOSSARY.md`                                                                                                            |

## Adım 5: Kesişen konular

**İlk commit'ten önce**

- [x] Tipli config doğrulaması (`src/env.ts`), yalnız örnek dosyalar repoda
- [x] gitleaks commit öncesi (lefthook) ve CI'da
- [x] Göç aracı: D1 migrations (`migrations/`)
- [x] RFC 9457 hata biçimi ve tek global yakalayıcı
- [x] İstek kimlikli JSON log, kişisel veri yok
- [x] Kod kalitesi kapıları, tek `make kontrol`, kanca ve CI
- [ ] CI geçince otomatik deploy (kapalı; ürün açar ve doğrular)
- [ ] Ayrı geliştirme ve canlı veritabanı (ürün: `wrangler d1 create`)
- [x] LICENSE, AGENTS.md, `docs/adr/`
- [ ] Yedek ve bir kez geri yükleme denemesi (ürün)

**İlk kullanıcıdan önce (ürün):** hata takibi, hız sınırı ve CORS şablonda hazır (ADR 0005; `ALLOWED_ORIGIN` ve `namespace_id` ürüne göre ayarla), kritik akış testleri, kişisel veri varsa gizlilik/silme akışı, bütçe uyarısı, public olmadan geçmiş taraması.

## Adım 6: Kalite senaryoları (ürün doldurur)

| Kalite  | Uyarı   | Yanıt   | Ölçü    |
| ------- | ------- | ------- | ------- |
| {{...}} | {{...}} | {{...}} | {{...}} |

## Riskler ve açık sorular

Bkz. `RISKS.md`. Açık sorular: {{ürün}}.

## İlk PR'lar

1. P0: şablondan repo, Adım 0, `database_id`, `make kontrol` yeşil.
2. İlk gerçek özellik `links` kalıbıyla.
