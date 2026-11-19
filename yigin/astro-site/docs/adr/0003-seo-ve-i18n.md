# 0003: SEO, i18n (TR/EN/DE) ve yasal sayfalar

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Site çok dilli ve aranabilir olmalı; Almanya'dan erişilen sitelerde Impressum ve Datenschutz zorunludur.
İki mevcut sitede SEO etiketleri elle yazılmıştı ve denetimsizdi: başlık uzunluğu, canonical, hreflang
tutarlılığı ve sitemap tarihleri hiçbir kapıda yoktu.

## Karar

- **Diller:** `src/i18n/tr.ts` tip kaynağıdır; `en.ts` ve `de.ts` `satisfies Ceviri` kullanır. Eksik ya da
  fazla anahtar `npm run tip` (astro check) ile kırılır; `index.test.ts` ayrıca anahtar eşitliğini ve boş
  metni denetler. Sayfalar `/<dil>/...` altındadır; kök `/` yalnız ana dile yönlendiren, `noindex` bir geçiştir.
- **SEO başlığı:** `Taban.astro` -> `Seo.astro` tek yerde `title`, `description`, `canonical`, her dil için
  `hreflang` ve `x-default` (= `ana_dil`), Open Graph, Twitter ve JSON-LD (ana sayfa `WebSite`, diğerleri
  `WebPage`) yazar. JSON-LD `<`, `>` ve `&` kaçışlıdır (etiketi kapatamaz) ve çalıştırılabilir script sayılmaz.
- **OG görseli:** `src/assets/og.png`, `astro:assets` (`getImage`) ile işlenir; özetli dosya adı önbelleğe uygundur.
  Kendi görselinle aynı yolda değiştir (1200x630).
- **Sitemap ve robots:** `src/pages/sitemap.xml.ts` ve `robots.txt.ts` kısa kendi uç noktalarıdır (entegrasyon
  bağımlılığı yok). Haritaya yalnız indekslenen sayfalar girer; `NOINDEX_SAYFALAR` (Impressum, Datenschutz)
  girmez. robots.txt hiçbir sayfayı engellemez (noindex etiketi görülebilsin).
- **lastmod git'ten:** sayfa dosyası ve `src/i18n` için son commit günü (`git log -1 --format=%cs`). `CI=true`
  iken sığ klon ya da git yokluğu derlemeyi kırar ve mesaj `fetch-depth: 0` ister (yanlış tarih yayınlanmaz);
  yerelde git yoksa, klasör depo değilse ya da klon sığsa `lastmod` hiç yazılmaz. Tarih uydurulmaz.
- **Yasal sayfalar:** Impressum ve Datenschutz yalnız `site.config.json` (`copier`: `site_sorumlu`, `site_adres`)
  alanlarını kullanır. Şablonda gerçek kişi bilgisi yoktur; öntanım `‹...›` yer tutucusudur ve
  `scripts/mimari_denetim.py` bunu kırmızı sayar. Metinler genel bir başlangıçtır, hukuki danışmanlık değildir.
- **Analitik:** yalnız `PUBLIC_CF_ANALYTICS_TOKEN` derleme değişkeni doluysa harici Cloudflare Web Analytics
  betiği eklenir (çerezsiz); CSP buna izin verir (ADR 0004). Boşsa hiçbir analitik yüklenmez.
- **SEO testi:** `tests/seo/dist.test.ts` derlenmiş `dist/` içinde her indekslenen sayfada canonical, hreflang
  (+ x-default ve hedeflerin varlığı), `title` ve `description` sınırı (`esikler.toml`: `seo_title`,
  `seo_aciklama`), og:image dosyası ve geçerli JSON-LD'yi; sitemap'te noindex sayfa olmadığını ve her
  indekslenen sayfanın bulunduğunu; robots.txt'yi; satır içi script/stil/olay işleyicisi/`data:` URL
  olmadığını doğrular.

## Değerlendirilen seçenekler

- **`@astrojs/sitemap`, `@astrojs/rss`:** yeni bağımlılık ve lastmod kuralı yine elle yazılacaktı; kısa kendi kodumuz testli.
- **Astro `i18n` yönlendirmesi:** 3 sabit dil için `[dil]` dinamik yolu daha basit; dil algılama gereksiz.
- **lastmod = derleme zamanı:** her derlemede değişir, arama motoru güvenini düşürür; git tarihi gerçek değişikliktir.

## Sonuçlar

- \+ SEO ve i18n kapıdadır: başlık uzunluğu, eksik çeviri, noindex sızıntısı derlemeyi kırar.
- \+ Yasal sayfalar tek yapılandırmadan beslenir; yer tutucu yayına çıkamaz.
- − CI'da tam klon (`fetch-depth: 0`) gerekir; ürün CI'ı bunu yapar.
- − Yeni bir dil eklemek `Dil` türünü, `site.config.json` diller dizisini ve bir çeviri dosyasını birlikte ister (tip bunu zorlar).

## Çıkış planı

`lib/seo.ts`, `lib/sitemap.ts` ve `lib/git-tarih.ts` Astro'dan bağımsız saf işlevlerdir; başka bir üretici
seçilirse bileşenler yeniden yazılır, testli çekirdek korunur.
