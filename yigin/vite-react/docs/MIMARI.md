# Mimari Karar Belgesi: {{URUN}} (sablon-vite-react)

Tarih: 2026-11-18 · Tür: masaüstü/çevrimdışı web uygulaması · Kademe: 1 (prototip / tek geliştirici)

> Şablondan yeni repo açılınca önce "Adım 0" doldurulur; `{{...}}` yer tutucuları gerçek değerlerle değişir. Kurallar: `~/.claude/skills/mimari/` (temiz-mimari.md, kod-kalitesi.md).

## İlkeler

- Varsayılanla başla, kanıtla sap; her sapma ADR ister (`docs/adr/`).
- [1Y] kararlara zaman harca, [2Y] kararları ucuz değiştir.
- Kurallar yazılı kalmaz, denetlenir: `npm run kontrol`.

## Adım 0: Ürün profili (yeni ürün doldurur)

| Soru                             | Cevap                                                      | Etkilediği karar             |
| -------------------------------- | ---------------------------------------------------------- | ---------------------------- |
| Ürün tek cümlede ne yapıyor?     | {{ÜRÜN_CÜMLESİ}}                                           | Modül sınırları              |
| Ürün türü?                       | Çevrimdışı web uygulaması (şablon sabit)                   | Yığın                        |
| Kullanıcı kim, ilk yıl kaç kişi? | {{KULLANICI}}                                              | Dağıtım                      |
| Sıralı ilk 3 kalite hedefi?      | {{KALİTE_1}}, {{KALİTE_2}}, {{KALİTE_3}}                   | Test çıtası                  |
| Neler yapılmayacak?              | {{YAPILMAYACAKLAR}} (şablonda: sunucu, hesap, senkron yok) | Kapsam                       |
| Web/mobil/masaüstü, SEO?         | Tarayıcı ve tek HTML dosyası; SEO yok                      | Arayüz                       |
| Gerçek zamanlı özellik?          | Yok                                                        | —                            |
| Veri türü ve boyutu?             | {{VERİ}}; şablonda küçük JSON (localStorage)               | Depo (ADR 0002)              |
| Uzun süren iş / dosya yükleme?   | {{İŞ}} / {{DOSYA}} (dosya içe aktarma varsa zod ile)       | Web Worker gerekir mi        |
| Giriş / roller?                  | Yok                                                        | —                            |
| Kişisel veri?                    | {{KİŞİSEL_VERİ}}; şablonda yok, veri cihazdan çıkmaz       | Gizlilik                     |
| LLM?                             | Yok                                                        | —                            |
| Çevrimdışı çalışmalı mı?         | Evet, zorunlu                                              | Yerel-öncelikli              |
| Aylık bütçe?                     | 0 €                                                        | Barındırma: statik/tek dosya |
| Haftalık saat, ilk sürüm?        | {{SAAT}} / {{HAFTA}}                                       | —                            |
| Ne kadar yaşayacak?              | {{ÖMÜR}}                                                   | Kalite çıtası                |

## Adım 1: Tek yönlü kapılar

| #   | Karar [1Y]                      | Varsayılan                        | Seçim                                                             | Gerekçe                                       | ADR  |
| --- | ------------------------------- | --------------------------------- | ----------------------------------------------------------------- | --------------------------------------------- | ---- |
| 1   | Amaç ve platform                | Profilden                         | Tarayıcı, çevrimdışı                                              | Sunucu maliyeti ve bakımı yok                 | —    |
| 2   | Veri sınıflandırması            | Kişisel veri en aza               | Veri cihazda kalır, dışarı gitmez                                 | GDPR yükü yok                                 | —    |
| 3   | Yığın ve barındırma             | Vite + React                      | Vite + React + TS; statik ya da tek HTML                          | Radar varsayılanı                             | 0001 |
| 4   | Ana veri deposu                 | SQLite/D1                         | localStorage, port arkasında                                      | Sunucusuz; ihtiyaç büyürse IndexedDB          | 0002 |
| 5   | Kimlik ve yetki                 | Hazır kütüphane                   | Uygulanamaz (hesap yok)                                           | Tek kullanıcı, yerel veri                     | —    |
| 6   | Veri modeli, kimlik, çevrimdışı | UUIDv7, UTC, çevrimiçi + önbellek | `crypto.randomUUID`, zaman damgası ms (UTC); çevrimdışı-öncelikli | Sunucu yok. UUIDv7 sıralama gerekirse eklenir | 0002 |
| 7   | API sözleşmesi                  | REST + OpenAPI                    | Uygulanamaz (API yok); sınır sözleşmesi zod şemaları              | Dış sınır: depo, dosya, URL                   | —    |
| 8   | Lisans                          | K27                               | Kod MIT; varlıklar CC0/CC BY, font OFL                            | NC/ND yok                                     | —    |
| 9   | Yedek, RPO/RTO                  | Günlük dışa aktarım               | Yok (veri cihazda); uygulama dışa aktarma ekler                   | RISKS.md'de                                   | —    |

## Adım 2: Katman tablosu

| Katman                                                                           | Varsayılan           | Seçim                                                            |
| -------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------- |
| Repo                                                                             | Ürün başına tek repo | Aynı                                                             |
| Arayüz                                                                           | Vite + React         | Aynı (ADR 0001)                                                  |
| UI                                                                               | Tailwind + shadcn/ui | Tailwind v4, shadcn yok (ADR 0003)                               |
| Mobil                                                                            | Responsive web / PWA | Responsive web                                                   |
| API, arka uç, ORM, cache, kuyruk, gerçek zamanlı, dosya depolama, e-posta, ödeme | Çeşitli              | Uygulanamaz (sunucu yok)                                         |
| Analitik                                                                         | Çerezsiz             | Yok (çevrimdışı)                                                 |
| Doğrulama                                                                        | zod                  | zod, her sınırda: depo okuma, dosya içe aktarma, URL parametresi |
| Test                                                                             | Vitest               | Vitest + Testing Library + Playwright (ADR 0005)                 |
| Derleyici                                                                        | —                    | TypeScript 6 (ADR 0006)                                          |

## Adım 3: Modüller ve temiz mimari

Kurallar `temiz-mimari.md`'de. Yön: `app/ → features/ → shared/`.

| Modül                    | Sorumluluk (tek cümle)                                                       | Sahip olduğu veri | Bağımlı olduğu modüller |
| ------------------------ | ---------------------------------------------------------------------------- | ----------------- | ----------------------- |
| `app`                    | Özellikleri ve adaptörleri birbirine bağlar, URL parametrelerini okur        | Yok               | features, shared        |
| `features/tasks` (örnek) | Görev ekleme, tamamlama ve listeleme kurallarını yönetir                     | Görev listesi     | shared                  |
| `shared`                 | Özelliklerin ortak, saf yardımcıları (Result, i18n, URL parametresi, kimlik) | Mesaj kataloğu    | Yok                     |
| {{YENİ_ÖZELLİK}}         | {{SORUMLULUK}}                                                               | {{VERİ}}          | {{BAĞIMLILIK}}          |

Özellik içi düzen: `core.ts` (saf kurallar, zod şemaları, port), `use-cases.ts` (düz fonksiyonlar), `*-store.ts` (adaptör), `components/` (React), `*.test.ts(x)`.

Sınır denetimi aracı: dependency-cruiser (`npm run sinir`), `.dependency-cruiser.cjs`. Ek olarak Biome core'da `window`, `document`, `localStorage`, `fetch` global'lerini yasaklar. Barrel dosyası yoktur (Biome `noBarrelFile`).

## Adım 4: Kalan alanlar

| Alan                              | Durum                  | Karar / gerekçe                                                                                           |
| --------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------- |
| Güvenlik ve tehdit modeli         | Karar                  | Sunucu yok; ana risk XSS: React kaçışı kullanılır, `dangerouslySetInnerHTML` yok, tüm girdi zod'dan geçer |
| Yapay zekâ / LLM                  | Uygulanamaz            | LLM yok                                                                                                   |
| Kalite hedefleri, SLO, performans | Ertelendi (2026-11-18) | Ürün profili gelince; tek dosya boyutu izlenir                                                            |
| Erişilebilirlik ve çok dillilik   | Karar                  | Biome a11y kuralları kapıda; metinler tr.json/en.json; `lang` özniteliği `setLocale` ile                  |
| Test stratejisi                   | Karar                  | Core birim (node), 1-2 bileşen testi, 1 e2e duman; core kapsama ≥ %80, haftalık mutasyon ≥ %60            |
| CI/CD, ortamlar                   | Karar                  | `ci.yml`: kontrol + e2e; deploy ürüne göre eklenir                                                        |
| Tedarik zinciri                   | Karar                  | Actions tam SHA ile sabit, Dependabot haftalık gruplu, `package-lock.json`, `npm audit`                   |
| Sırlar ve yapılandırma            | Karar                  | Sır yok; gitleaks kanca ve CI'da; env gerekirse zod ile açılışta                                          |
| Gözlem ve işletim                 | Ertelendi (2026-11-18) | Sunucu yok; istemci hata takibi ürün yayına çıkarken                                                      |
| Maliyet ve kota                   | Karar                  | 0 €; statik barındırma                                                                                    |
| Pipeline türü                     | Uygulanamaz            | Video/veri hattı yok                                                                                      |
| Riskler ve sözlük                 | Karar                  | `RISKS.md`, `GLOSSARY.md`                                                                                 |

## Adım 5: Kesişen konular

- [x] Tipli config doğrulaması: env yok (`.env.example` açıklamalı); URL parametresi zod ile
- [x] gitleaks commit öncesi (lefthook) ve CI'da
- [ ] Göç aracı: uygulanamaz (sunucu veritabanı yok); depo anahtarı sürümlü (`.v1`)
- [ ] RFC 9457 hata biçimi, istek logu: uygulanamaz (API yok)
- [x] Kod kalitesi kapıları, tek `make kontrol`, kanca ve CI
- [ ] Otomatik deploy: ürüne göre eklenir
- [x] LICENSE, AGENTS.md, `docs/adr/`
- [ ] Yedek: uygulama dışa aktarma ekleyince

## Adım 6: Kalite senaryoları

| Kalite              | Uyarı               | Yanıt                                      | Ölçü                                 |
| ------------------- | ------------------- | ------------------------------------------ | ------------------------------------ |
| Çevrimdışı çalışma  | Ağ yok              | Uygulama tek HTML'den açılır, veri cihazda | `dist-tek/index.html` ağsız açılır   |
| Değiştirilebilirlik | Depo motoru değişir | Yalnız yeni adaptör yazılır                | core ve use-cases dosyaları değişmez |
| Doğruluk            | Bozuk depo verisi   | Zod reddeder, uygulama çökmez              | `local-storage-store.test.ts`        |

## Riskler ve açık sorular

Bkz. `RISKS.md`. Açık soru: ürün büyürse IndexedDB'ye ne zaman geçilir?

## İlk PR'lar

1. P0: şablondan repo, Adım 0 doldurma, ad değişikliği
2. İlk gerçek özellik `features/<ad>/`; `tasks` silinir
