# 0005: Seçmeli modüller: blog, waitlist, alt-alan

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Çoğu içerik sitesi bir blog, bazıları bir bekleme listesi ve bir uygulama alt alanı ister; bunlar her siteye gerekmez
ve gereksiz kod kapı yükü, saldırı yüzeyi ve bakım demektir. Modül dosyaları yalnız seçilince üretilmeli, seçilmeyince
site (prototip dahil) aynen yeşil kalmalıdır.

## Karar

`copier` sorusu `moduller` (çoklu seçim: `blog`, `waitlist`, `alt-alan`; öntanım boş). Modüle ait dosyaların **adı**
koşulludur (`{% if 'blog' in moduller %}blog{% endif %}`): seçilmeyen modülün dizini/dosyası hiç üretilmez. İçerik
taşıyan paylaşımlı dosyalar (`wrangler.jsonc`, `worker/index.ts`, `content.config.ts`) `.jinja` olup koşullu blok içerir.

- **blog:** Astro içerik koleksiyonu (`src/content/blog/<dil>/<slug>.md`, şema: başlık ≤ 45, açıklama ≤ 160, tarih).
  Sayfalar `/<dil>/blog/` ve `/<dil>/blog/<slug>/`; yazı hangi dillerde varsa hreflang yalnız onları verir.
  RSS (`/<dil>/rss.xml`) saf işlevle (`src/lib/rss.ts`, testli) üretilir; tarih içerikten gelir, derleme zamanı yazılmaz.
  Sitemap blog dosyalarını kendiliğinden görür (`import.meta.glob`); SEO testi `dist/` içindeki her sayfayı gezdiği için
  blog sayfaları da kapsanır.
- **waitlist:** `worker/bekleme/`: saf çekirdek (`core.ts`: kayıt, onay, çıkış, onay e-postası metni) portlar arkasında
  (`BeklemeDeposu`, `OnayGondericisi`, Turnstile, hız sınırı, belirteç, saat); D1 gerçeklemesi `d1-depo.ts`, HTTP `ucu.ts`.
  Akış: POST `/api/bekleme` (honeypot, doğrulama, hız sınırı, Turnstile) -> kayıt `onay-bekliyor` + onay e-postası ->
  GET `/api/bekleme/onayla?t=` kaydı `onayli` yapar (çift onay) -> GET `/api/bekleme/cik?t=` kaydı e-posta dahil siler.
  Var olan adres sızdırılmaz (hep aynı yanıt). Onaysız kayıtlar 48 saat sonra günlük cron (`scheduled`) ile silinir
  (`temizlik.ts`). Belirteçler 128 bit rastgeledir; veritabanı AB jurisdiction'ında (`jurisdiction: "eu"`) otomatik
  oluşturulur, göç `migrations/` altındadır. **Ödeme ve başka kişisel veri yoktur.** Onay e-postası gönderimi port
  arkasındadır: gerçek adaptör `send_email` bağlamasıdır (Email Sending, doğrulanmış gönderen alan adı); başka bir
  sağlayıcı yalnız adaptörü değiştirir. Çıkış/onay bağlantıları GET'tir (e-postadan tek tıkla); önizleme tarayıcılarının
  bağlantıyı açması en kötü ihtimalle kaydı siler (gizlilik yönünde güvenli hata).
- **alt-alan:** `wrangler.jsonc` içinde `{{ alt_alan }}.{{ alan_adi }}` için ikinci `custom_domain` route'u. Aynı içerik
  iki adreste yayınlanır; canonical her zaman ana alanı gösterir, yinelenen içerik cezası oluşmaz.

## Testler ve kapılar

Her modülün testi kendi dizinindedir (RSS, bekleme çekirdeği, D1 ile uç testi, temizlik). Modülsüz üründe bu testler
ve kodlar yoktur; yeşil kalan temel testler aynıdır. `betikler/kir/astro-site.moduller.sh` modül kapılarını bilerek
kırar (RSS sırası, içerik şeması, Turnstile, çift onay, silme, temizlik süresi, D1 jurisdiction).

## Değerlendirilen seçenekler

- **Her şeyi her ürüne koymak:** kullanılmayan kod ölü kod kapısına takılır, saldırı yüzeyi büyür.
- **Ayrı şablonlar:** modül başına yığın kopyası senkron sorunu doğurur; tek yığında koşullu ad daha az kayma yapar.
- **Tek tıkla yerine onay sayfası (çıkış için):** statik sitede ek sayfa ve form gerektirir; bu şablonda gerekçeli olarak sade bırakıldı.

## Sonuçlar

- \+ Seçilmeyen modül hiçbir iz bırakmaz; seçilen modül testli ve kırılabilir kapılıdır.
- \+ Bekleme listesi AB veri bölgesinde, ödemesiz ve silinebilir.
- − Koşullu dosya adları şablonu okumayı zorlaştırır; modül listesi bu ADR'dedir.
- − E-posta gönderimi Cloudflare Email Sending'e (doğrulanmış alan adı) bağlıdır.

## Çıkış planı

Modül dizinleri bağımsızdır: dizini ve `index.ts` içindeki iki satırı silmek modülü kaldırır.
