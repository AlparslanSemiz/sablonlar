# 0005: Mimari kurallar araçla: dependency-cruiser

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Temiz mimari kuralları (AGENTS.md) yazılı kalırsa çürür; `npm run sinir` her kuralı derlemede denetler.

## Karar

`.dependency-cruiser.cjs` kuralları (hepsi `error` düzeyinde, her birinin `comment`'i düzeltme yönünü verir):

- Çekirdek (`core.ts`, `use-cases.ts`) hono, D1/ORM, platform, route/görünüm ve Node yerleşiklerini import etmez.
- `gorunum-saf`: `sayfalar.tsx` yalnız düz veriyi HTML'e çevirir; kullanım durumu ve adaptör import etmez.
- `adaptor-yalniz-baglama-noktasindan`: `d1-*.ts` ve `kripto-*.ts` adaptörlerini yalnız `src/index.tsx` import eder (kural 8).
- `cozulemeyen-modul-yok`: çözülemeyen import hata (`cloudflare:*` sanal modülleri dışlı).
- `yetim-modul-yok` (no-orphans): hata düzeyinde; test, `.d.ts` ve yapılandırma dosyaları dışlı.
- `dongu-yok` ve `dongu-yok-klasor`: modül ve klasör döngüsü yok (`test/` yardımcıları uygulamayı parametre alır).
- `routes-zod-ister` (required): her `routes.tsx` formu zod şemasıyla ayrıştırır (kural 5).
- Taranan modül 0 ise kapı kırmızıdır (`scripts/sinir.mjs`).

## Değerlendirilen seçenekler

- **Yalnız kod incelemesi:** tutarsız, unutulur.
- **ESLint import kuralları:** yığında ESLint yok (Biome); ikinci araç gerekir.
- **dependency-cruiser:** seçildi; diğer TS yığınlarıyla aynı araç ve kural adları.

## Sonuçlar

- \+ Kural ihlali PR'da kırmızı, mesaj düzeltme yönünü söyler.
- − `.tsx` görünümleri de taranır; JSX çalışma zamanı (`hono/jsx`) çekirdekte yasaktır.
