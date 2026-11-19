# 0006: Mimari kurallar araçla denetlenir (kural 8 dahil), yetim modül uyarıdır

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Kural 8 (bağımlılıklar tek bağlama noktasında birleşir) yazılıydı ama denetlenmiyordu: `worker/` altındaki herhangi bir dosya D1 deposunu ya da e-posta/hız sınırı/Turnstile adaptörlerini doğrudan import edebiliyordu. Ayrıca çözülemeyen import sessiz yeşil üretebiliyordu. Bu yığının kendine özgü iki koşulu var: Astro'nun `astro:` sanal modülleri ve Worker'ın `cloudflare:` modülleri diskte dosya değildir; `.astro` dosyalarını dependency-cruiser okumaz.

## Karar

`.dependency-cruiser.cjs` aynı araçla şu kuralları taşır:

- **Kural 8, `adaptor-yalniz-baglama-noktasindan` (hata):** `worker/*/adaptorler.ts` ve `worker/*/d1-*.ts` yalnız `worker/index.ts` ve uç dosyaları (`worker/*/ucu.ts`, cron girişi `worker/*/temizlik.ts`) tarafından import edilir. Test dosyaları muaftır. `worker/core/` zaten hiçbir şey import edemez (`worker-core-saf`).
- **`cozulemeyen-modul-yok` (hata):** `couldNotResolve`. `astro:*`, `cloudflare:*` ve `virtual:*` `pathNot` ile dışlanır; başka çözülemeyen her import kapıyı kırar.
- **`dongu-yok-klasor` (hata):** `circular` kuralı `scope: "folder"` ile ikinci kez; klasörler arası döngü yakalanır.
- **`yetim-modul-yok` (`no-orphans`, UYARI):** test, `.d.ts` ve yapılandırma dosyaları dışlanır. Düzey `warn`'dır; `scripts/sinir.mjs` uyarıyı listeler ama kapıyı kırmaz.
- **`comment`:** her kuralda düzeltme yönü yazılıdır; `sinir.mjs` ihlalle birlikte basar.
- **`required` (zod) kuralı yok:** hono ürünündeki `routes.ts` + zod kuralının karşılığı burada anlamsızdır. Astro ürününde `routes.ts` kuralı ve zod bağımlılığı yoktur; kenarda doğrulama `worker/core/iletisim.ts` içindeki saf, testli işlevlerle yapılır (ADR 0004) ve uç dosyaları ham girdiyi yalnız bu işlevlere verir. Var olmayan bir bağımlılığı kural uğruna eklemek yerine yapı kuralı atlanır.

Her hata düzeyi kural kir/ senaryosuyla bilerek kırılıp kırmızı görülür (`betikler/kir/astro-site.mimari.sh`).

## Değerlendirilen seçenekler

- **`no-orphans` hata düzeyinde (hono ve vite gibi):** iskelet temiz (0 yetim) ama `.astro` sayfaları cruise edilmez; yalnız bir `.astro` dosyasından kullanılan, test ve import'u olmayan bir `src/lib/*.ts` yardımcısı yanlış pozitif yetim sayılırdı. Yanlış alarm kapıyı kırıp gevşetme baskısı yaratırdı; `warn` seçildi.
- **`.astro` dosyalarını okumak (depcruise `--extensions` ile Astro derleyicisi ya da `astro check` çıktısı):** yanlış pozitifi kaldırır ama kırılgan bir çevirici ve ek bağımlılık gerekir; bu değere göre fazla. Gelecekte araç `.astro`'yu desteklerse `no-orphans` hataya yükseltilir.
- **Mevcut araçla (dependency-cruiser) kural eklemek:** seçildi; yapılandırma tek yerde, ek bağımlılık yok.
- **Ayrı araç (Sheriff, eslint-plugin-boundaries):** ikinci araç ve ikinci yapılandırma; Sheriff TypeScript 7'yi desteklemiyor.

## Sonuçlar

- \+ Kural 8 insan gözüne bırakılmaz; çözülemeyen import sessiz yeşil olamaz.
- − Yetim modül yalnız uyarıdır: `.astro` kaynaklı yanlış pozitif riski bilinçle kabul edildi; uyarı çıktıda görünür.
- − Kenar doğrulaması (kural 5) bu yığında araçla değil testle ve kod incelemesiyle korunur.

## Çıkış planı

Kurallar tek yapılandırma dosyasında; bir kural gürültülüyse ADR ile `warn`'a çekilir ya da silinir, araç değişmez.
