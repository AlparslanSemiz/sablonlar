# 0002: Astro statik çıktı ve Cloudflare Worker

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Çok dilli, aranabilir (SEO), erişilebilir ve ucuz işletilen siteler için tekrar kullanılacak başlangıç noktası
gerekiyor. Site statik içeriktir; dinamik ihtiyaç yalnız iletişim formu (ve isteğe bağlı bekleme listesi) ile
güvenlik başlıklarıdır. Mevcut iki sitede (kişisel site, stüdyo sitesi) Worker kodu kopyalanmış, ilkinde testler
var, ikincisinde test ve CI yok ve her push yayına gidiyordu.

## Karar

Astro **statik** çıktı (`output: "static"`, `dist/`) üretir; küçük bir Cloudflare Worker (`worker/index.ts`)
hem statik varlıkları (`assets` bağlaması, `run_worker_first`) hem form ucunu sunar. Böylece CSP ve güvenlik
başlıkları statik sayfalarda da Worker'dan gelir. Worker'ın saf mantığı `worker/core/` altındadır (framework,
ağ ve dosya sistemi yok, birim testli); G/Ç ve bağlama `worker/index.ts`'dedir. `src/` (site) ve `worker/`
birbirini import etmez. Astro'nun `inlineStylesheets: "never"` ve `assetsInlineLimit: 0` ayarları satır içi
stil ve `data:` URL'sini engeller (CSP'de `unsafe-inline` yok). Sitemap ve RSS Astro entegrasyonu yerine kısa
kendi uç noktalarıyla üretilir (yeni bağımlılık yok; `lastmod` git geçmişinden).

## Değerlendirilen seçenekler

- **Astro statik + Worker (seçilen):** sunucusuz, ucuz, başlıklar tek yerde; iki sitede kanıtlanmış düzen.
- **Astro SSR (`@astrojs/cloudflare`):** her istekte çalışma zamanı ve yeni bağımlılık; içerik siteleri için gereksiz.
- **Salt statik barındırma (Pages/başlık dosyası):** iletişim formu ve hız sınırı için yine Worker gerekir; başlık kuralları ayrı kalır.
- **Next.js:** SSR gerekmiyor, yenilik jetonu ister.

## Sonuçlar

- \+ Tek dağıtım birimi; güvenlik başlıkları ve form ucu testli ve ağsız.
- \+ Site (`src/`) ile Worker (`worker/`) kopyasız, sınır araçla denetlenir.
- − Astro ana sürümleri hızlı değişir; Dependabot PR'larında `npm run kontrol` ve e2e ile denenir.
- − Worker ücretsiz katman sınırları (CPU, istek) aşılırsa ücretli plan gerekir.

## Çıkış planı

Core Worker'dan bağımsızdır; Astro yerine başka bir statik üretici seçilirse yalnız `src/` yeniden yazılır,
`worker/` aynen kalır.
