# Riskler ve bilinçli kestirmeler

| Tarih      | Konu                     | Risk / kestirme                                                                                                                    | Gözden geçirme                                            |
| ---------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 2026-11-18 | TypeScript 6             | dependency-cruiser 18.8 TS 7.0 API'sini desteklemiyor (>=7.1 ya da <7 ister); TS `^6` sabit.                                       | dependency-cruiser TS 7.1 desteği çıkınca TS 7'ye geç     |
| 2026-11-18 | Dev bağımlılık uyarıları | `npm audit`: StrykerJS zincirinde `minimatch`/`qs` (orta, yalnız dev, çalışma zamanına girmez).                                    | Stryker güncellemesinde                                   |
| 2026-11-18 | Test aracı adı           | `@cloudflare/vitest-pool-workers` kullanımdan kalktı, `@cloudflare/vitest-plugin` kullanılıyor; Cloudflare API'si hızlı değişiyor. | Dependabot PR'larında                                     |
| 2026-11-18 | Deploy kapalı            | Otomatik deploy yorumda; ilk üründe açılıp çalıştığı doğrulanmadı (Adım 5 maddesi).                                                | Her üründe ilk deploy                                     |
| 2026-11-18 | Sözleşme istemci tipleri | `openapi-typescript` ile istemci tipi üretimi yok (şablonda istemci yok).                                                          | İstemci eklenince `kontrol`'a "üretilen tip güncel" adımı |
| 2026-11-18 | Girinti ≤ 3              | Biome'da bu eşiği ölçen kural yok; inceleme ve karmaşıklık kuralı dolaylı tutuyor.                                                 | Biome kuralı gelince                                      |
| 2026-11-18 | Hız sınırı, kimlik yok   | Örnek API açık ve kimliksiz; ürün canlıya çıkmadan önce kimlik ve hız sınırı şart.                                                 | Canlı öncesi (MIMARI Adım 5)                              |
| 2026-11-18 | Env doğrulama zamanı     | Workers'ta env modül yüklenirken yok; doğrulama izolat başına ilk istekte yapılır.                                                 | —                                                         |
