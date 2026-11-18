# 0008: Şema sürümlü yedek, bozuk veri karantinası ve CSP

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Veri yalnız cihazdadır; kullanıcı ona yedek alamaz, bozulursa uygulama sessizce üzerine yazardı (eski RISKS.md satırı).
İçe aktarma dışarıdan gelen veridir; XSS tek ciddi tehdittir ve statik barındırmada HTTP başlığı koymak her zaman mümkün değildir.

## Karar

1. **Yedek:** `yedek.ts` kayıt biçimini tanımlar: `{ "surum": 2, "gorevler": [...] }`. Depo (localStorage) ve dışa aktarma dosyası aynı biçimi kullanır. Okuma: JSON ayrıştır → sürümü zod ile oku → gelecek sürümse reddet → sürüm göçlerini sırayla uygula (v1 `tasks` alanını `gorevler` yapar) → güncel şemayı zod ile doğrula.
2. **Atomik içe aktarma:** `importUseCase` önce tümünü ayrıştırıp doğrular; yalnız başarıda tek `save` yapar. Hata (`bozuk-json`, `yanlis-sema`, `gelecek-surum`, `goc-hatasi`) olursa depoya hiç yazılmaz, eski veri aynen kalır. İçe aktarma listeyi değiştirir (birleştirmez).
3. **Karantina:** depodan okunan veri okunamazsa silinmez; `<anahtar>.karantina.<zaman>` anahtarına taşınır (kopya yazılamazsa asıl veri yerinde kalır, okuma hata verir) ve arayüz kullanıcıyı bilgilendirir. Port: `TaskStore.load()` `{ tasks, quarantine }` döndürür.
4. **CSP:** `index.html` içinde meta etiketi: `default-src 'none'; script-src 'self'; style-src 'self'; ...`. Tek dosya derlemesinde JS ve CSS HTML'e gömülür; `vite.config.ts` içindeki `csp` eklentisi (`vite-plugin-singlefile`'dan sonra, `enforce: "post"`) gömülü blokların sha256 özetlerini derleme sonrası `script-src`/`style-src` içine yazar, `unsafe-inline` gerekmez. (singlefile derleme sırasında bu yüzden "CSP gömülü kodu engelliyor" uyarısı basar; özetler ondan sonra yazılır, uyarı zararsızdır.) Geliştirme sunucusunda meta kaldırılır (HMR satır içi betik ister).
5. **zod JIT kapalı:** zod 4 şema kurarken `new Function` yoklar; CSP altında bu yoklama `securitypolicyviolation` üretir. `core.ts` şemalardan önce `z.config({ jitless: true })` çağırır (`yedek.ts` core'u import ettiği için o da sonradan gelir). `unsafe-eval` eklenmez.
6. **Doğrulama:** Playwright testi `securitypolicyviolation` ve konsol hata/uyarılarını dinler; `build` (vite preview) ve `build:tek` (dosyadan) için ihlal 0. Ayrıca axe ile ciddi/kritik erişilebilirlik ihlali 0.
7. **Eski anahtar verisi:** depo anahtarı `<ad>.tasks.v1` üründe üretim anında sorulan ada bağlıdır. Yeni üretilen ürünlerde eski bir anahtar (şablonun eski sabit anahtarı) verisi yoktur; bu yüzden eski anahtardan göç yazılmadı. Anahtardaki `.v1` anahtar kuşağıdır; kayıt biçimi sürümü verinin içindeki `surum` alanındadır.

## Değerlendirilen seçenekler

- **Bozuk veriyi boş sayıp üzerine yazmak (eski davranış):** sessiz veri kaybı.
- **Birleştirerek içe aktarma:** çakışma kuralları gerekir; şablon için aşırı.
- **CSP için `unsafe-inline`/`unsafe-eval`:** XSS korumasını boşaltır.
- **HTTP başlığıyla CSP:** barındırmaya bağlı; tek dosya dağıtımda yok. Meta etiketi her yerde çalışır (frame-ancestors gibi bazı yönergeler hariç).

## Sonuçlar

- \+ Kullanıcı yedek alabilir; bozulma veri kaybına dönmez; CSP ihlali CI'da yakalanır.
- − Karantina anahtarları localStorage'da birikir (temizlik arayüzü yok); zod JIT'siz biraz yavaştır (bu boyutta ihmal edilebilir).

## Çıkış planı

Depo IndexedDB'ye geçerse karantina aynı portun arkasında kalır; CSP HTTP başlığına taşınırsa meta kalır, başlık eklenir.
