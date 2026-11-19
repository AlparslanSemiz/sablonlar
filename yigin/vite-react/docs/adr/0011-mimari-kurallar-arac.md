# 0011: Mimari kurallar araçla denetlenir (kural 8 dahil)

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Kural 8 (bağımlılıklar tek bağlama noktasında birleşir) yazılıydı ama denetlenmiyordu: `features/` ve `platform/` ayrımı kuralları (ADR 0009) vardı, fakat `app/` altındaki başka bir dosya ya da `shared/` bir platform adaptörünü ya da `*-store.ts` deposunu doğrudan import edebiliyordu. Ayrıca çözülemeyen import ve bağlanmamış (yetim) modül sessiz yeşil üretebiliyordu.

## Karar

`.dependency-cruiser.cjs` aynı araçla şu kuralları taşır (hepsi hata düzeyindedir):

- **Kural 8, `adapters-only-from-compose`:** `src/platform/**` ve `features/*/*-store.ts` yalnız `src/app/compose.ts` tarafından import edilir. `platform/` kendi içinde serbesttir (adaptör adaptörü kullanabilir); testler muaftır (zaten cruise dışıdır).
- **`no-unresolvable`:** `couldNotResolve` hata. `includeOnly` çözülemeyen göreli import'u sessizce düşürdüğü için `includeOnly`'ye `^\.{1,2}/` eklendi. Sanal modüller (`virtual:`) `pathNot` ile dışlanır.
- **`no-orphans`:** hata. İskelet temizdir (tüm kombinasyonlarda 0 yetim). Test, `.d.ts` ve yapılandırma dosyaları dışlanır; `main.tsx` zaten cruise dışıdır.
- **`no-circular-folders`:** `circular` kuralı `scope: "folder"` ile ikinci kez; modül döngüsü olmadan klasörler arası yön ihlali yakalanır (örn. `shared` <-> `platform`).
- **`comment`:** her kuralda düzeltme yönü yazılıdır; `scripts/sinir.mjs` ihlalle birlikte basar. `warn` düzeyindeki ihlaller listelenir ama kapıyı kırmaz.

Her kural kir/ senaryosuyla bilerek kırılıp kırmızı görülür (`betikler/kir/vite-react.mimari.sh`).

## Değerlendirilen seçenekler

- **Mevcut araçla (dependency-cruiser) kural eklemek:** seçildi; yapılandırma tek yerde, `sinir.mjs` kapısı hazır, ek bağımlılık yok.
- **Ayrı araç (`@boundaries/eslint-plugin`, Sheriff):** daha zengin ifade, ama Biome kullanan bir üründe ESLint'i yalnız bu iş için geri getirmek ikinci araç ve ikinci yapılandırma demektir; Sheriff TypeScript 7'yi desteklemiyor.
- **`no-orphans` `warn` düzeyinde başlamak:** iskelet temiz olduğu için çıktı okunmayan bir uyarıya dönerdi; hata seçildi. Yetim çıkarsa düzeltme sil ya da `compose.ts`/`app/` üzerinden bağla'dır.
- **`includeOnly`'yi kaldırmak:** çözülemeyen import görünürdü ama `node_modules` altındaki her paket grafa girip modül sayısını şişirir ve sıfır-modul kapısının dayandığı `includeOnly` sınırını ortadan kaldırırdı; kalıp genişletildi.

## Sonuçlar

- \+ Kural 8 insan gözüne bırakılmaz; çözülemeyen import ve yetim modül sessiz yeşil olamaz.
- − `.tsx` dışındaki dinamik bağlar (`import.meta.glob` ile yüklenen `platform/tauri/*`) depcruise grafında kenar değildir; bu dosyaların denetimi yalnız kendi içlerindeki import'lar kadardır.
- − `no-test-imports-from-prod` kuralı testler cruise dışı olduğu için fiilen sessizdir; test import'unu Biome/kod incelemesi yakalar.

## Çıkış planı

Kurallar tek yapılandırma dosyasında; bir kural gürültülüyse ADR ile `warn`'a çekilir ya da silinir, araç değişmez.
