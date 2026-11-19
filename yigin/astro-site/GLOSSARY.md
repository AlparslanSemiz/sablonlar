# Sözlük

Kod, test ve belgede aynı ad kullanılır. Yeni terim buraya eklenir.

| Terim                    | Anlam                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| Site yapılandırması      | `site.config.json`: alan adı, ana dil, diller ve yasal bilgiler (sorumlu, adres) tek yerde.    |
| Ana dil (`anaDil`)       | Kök yolun yayınlandığı dil; diğer diller `/tr/`, `/en/`, `/de/` altındadır.                    |
| Yer tutucu               | `‹...›` ile işaretli, doldurulması gereken değer; doluncaya kadar `mimari_denetim` kırmızıdır.  |
| Impressum                | Alman hukukunda (DDG §5) zorunlu yasal künye sayfası; `noindex`, sitemap dışı.                |
| Datenschutz              | Gizlilik bildirimi sayfası; `noindex`, sitemap dışı.                                          |
| Worker                   | Cloudflare Worker (`worker/`): statik varlıkları ve form ucunu sunar, güvenlik başlıklarını ekler. |
| Core                     | `worker/core/`: saf kurallar; framework, ağ ve dosya sistemi bilmez.                          |
| Varlık (asset)           | Derlenen statik dosya (`dist/`); Worker `ASSETS` bağlamasıyla sunar.                          |
| Kapı                     | CI'da derlemeyi kıran otomatik denetim (biome, astro check, depcruise, knip, vitest, SEO).    |
| lastmod                  | Sitemap'te sayfanın son değişiklik tarihi; git geçmişinden hesaplanır.                        |
| Seviye                   | `prototip` ya da `urun`; pahalı kapıları (knip, kapsama, mutasyon, e2e, Lighthouse, lychee) açar. |
| Honeypot                 | İnsanın görmediği, botun doldurduğu gizli form alanı; doluysa gönderim reddedilir.            |
| Turnstile                | Cloudflare'in çerezsiz bot doğrulaması; sunucu tarafı doğrulama Worker'dadır.                 |
