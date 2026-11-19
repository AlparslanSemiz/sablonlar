# 0009: Platform katmanı (src/platform) ve PWA

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Uygulama tarayıcıda çalışır; aynı kod mağazasız (0 €) kurulabilmeli, ağ olmadan açılmalı ve ileride masaüstü kabuğuna (ADR 0010) sarılabilmeli. Depolama, dosya, bildirim ve güncelleme ortama göre değişir; özellik kodu (`features/`) bunları bilmemeli.

## Karar

1. **Portlar features tarafında:** `src/features/tasks/portlar.ts` arayüzleri tanımlar (`DosyaPortu`, `BildirimPortu`, `KaliciDepoPortu`, `GuncellemePortu`, `HamDepo`). `TaskStore` portu `core.ts`'tedir. Adaptörler `src/platform/web/` altındadır; `compose.ts` (tek bağlama noktası) seçer.
2. **Web adaptörleri:** IndexedDB deposu (`indexeddb-depo.ts`; biçim ve karantina localStorage ile aynı: `yedek.ts`, ADR 0008) + `navigator.storage.persist()`; dosyaya yedek (`dosya.ts`: File System Access, yoksa ya da hata varsa indirme); Web Notification (`bildirim.ts`; izin yalnız kullanıcı eyleminden sonra sorulur).
3. **Depo seçimi:** öntanımlı localStorage kalır (mevcut ürünlerin verisi ve tek dosya derlemesi `file://` altında IndexedDB/persist güvenilir değildir). IndexedDB derlemede `VITE_WEB_DEPO=indexeddb` ile açılır; ilk açılışta localStorage verisi bir kez kopyalanır (kayıt hiç yokken), eski veri silinmez (ADR 0003 çıkış planı).
4. **PWA:** `public/manifest.webmanifest`, `public/sw.js`, `public/surum.json`. Service worker yalnız üretim derlemesinde ve http(s) üzerinde kaydolur; `build:tek` (tek dosya, `file://`) ve geliştirmede kayıt yoktur, `public/` o çıktıya girmez. Önbellek sürümü ve dosya listesi derlemede `sw.js` içine yazılır (`vite.config.ts` `sw-onbellek`); önbellek-öncelikli, `surum.json` ve `sw.js` her zaman ağdan.
5. **Güncelleme bildirimi:** yeni worker kurulup beklemeye geçince `GuncellemeBildirimi` gösterilir; `skipWaiting` yalnız kullanıcı "Güncelle" deyince (iletişim: `ATLA`), sonra sayfa yenilenir.
6. **min_version:** `public/surum.json` `{ version, min_version }` taşır. Çalışan sürüm `min_version`'dan eskiyse arayüz uyarır (`src/shared/surum.ts`, saf ve testli). Derleme, `surum.json` `version`'ının package.json ile aynı ve `min_version ≤ version` olduğunu doğrular. Sürüm yükseltirken iki dosya birlikte değişir.
7. **Sınır kuralları (dependency-cruiser):** `features ↛ platform`, `platform/web ↛ platform/tauri`, `platform ↛ app`, `shared ↛ platform`.
8. **CSP:** `manifest-src 'self'; worker-src 'self'` eklendi; başka gevşetme yok.
9. **Çevrimdışı kanıtı:** `e2e/cevrimdisi.spec.ts` ağ kapalıyken sayfayı yeniler, açar ve görev ekler; `min_version` uyarısı ve tek dosya derlemesinde kayıt olmaması da denenir.

## Değerlendirilen seçenekler

- **Workbox / vite-plugin-pwa:** hazır ve kapsamlı, ama yeni bağımlılık ve ek soyutlama; önbellek ihtiyacı küçük (hashli statik dosyalar). Gerekirse sonradan geçilir.
- **IndexedDB'yi öntanımlı yapmak:** büyük veri için doğru, ama mevcut verinin göçü ve tek dosya derlemesi için risk; port sayesinde açma bir derleme bayrağıdır.
- **Platforma göre ayrı derleme ya da ayrı şablon:** kod ikilenir; port + adaptör aynı kodu paylaşır.
- **Her güncellemede otomatik `skipWaiting`:** açık sekmede kullanıcıyı habersiz yenilerdi (form verisi kaybı); onaylı geçiş seçildi.

## Sonuçlar

- \+ Özellik kodu ortamdan bağımsız; yeni ortam yeni adaptördür. Çevrimdışı açılış CI'da kanıtlı.
- − `sw.js` elle yazılmış küçük bir önbellekleyici: yeni dosya türleri (font vb.) `DOSYALAR` listesine derlemeyle girer ama çalışma anı önbelleği yoktur.
- − Manifest simgesi SVG: bazı tarayıcılar kurulabilirlik için PNG ister; gerçek ürün 192/512 PNG ekler.
- − File System Access yalnız Chromium'dadır; diğerlerinde indirme yedeği çalışır.

## Çıkış planı

Workbox'a geçiş: `sw.js` ve `sw-onbellek` eklentisi silinir, eklenti kurulur; port ve `GuncellemeBildirimi` aynı kalır. IndexedDB adaptörü silinirse `compose.ts` tek satır değişir.
