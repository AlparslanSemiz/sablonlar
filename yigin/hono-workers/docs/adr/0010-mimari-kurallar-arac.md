# 0010: Mimari kurallar araçla denetlenir (kural 5 ve 8 dahil)

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Temiz mimari kurallarından ikisi yalnız yazılıydı: kural 8 (bağımlılıklar tek bağlama noktasında birleşir) ve kural 5 (kenarda şema: istek girdisi zod ile doğrulanır). Yazılı kural çürür (ADR 0005); ajan ya da insan `routes.ts` içinden `d1-store.ts` import ettiğinde derleme geçer, kimse fark etmez. Ayrıca iki sessiz yeşil yolu vardı: çözülemeyen import ve bağlanmamış (yetim) modül.

## Karar

`.dependency-cruiser.cjs` aynı araçla şu kuralları taşır (yeni araç yok; hepsi hata düzeyindedir):

- **Kural 8, `adaptor-yalniz-baglama-noktasindan`:** `features/*/d1-*.ts`, `bildirim.ts` ve `saglayici-*.ts` adaptörlerini yalnız `src/index.ts` import eder. Test dosyaları muaftır (adaptörü gerçek D1 ile sınarlar).
- **Kural 5, `routes-zod-ister` (`required`):** her `features/*/routes.ts`, `zod` ya da `@hono/zod-openapi`'ye bağlı olmalıdır. Rota dosyası şema olmadan girdi okuyamaz.
- **`cozulemeyen-modul-yok`:** `couldNotResolve` hata. Çözülemeyen import modülü taramanın dışında bırakır ve ihlal listesi boş görünür (sıfır modül olayının kardeşi). Sanal modüller (`cloudflare:workers`, testlerde) `pathNot` ile dışlanır.
- **`yetim-modul-yok` (`no-orphans`):** hata. İskelet temizdir (tüm profil kombinasyonlarında 0 yetim); yetim modül ölü kod ya da bağlanmamış özelliktir. Test, `.d.ts` ve yapılandırma dosyaları dışlanır; bunları kimse import etmez.
- **`dongu-yok-klasor`:** `circular` kuralı `scope: "folder"` ile ikinci kez; modül döngüsü olmadan klasörler arası yön ihlali (örn. `shared` <-> `platform`) yakalanır.
- **`comment`:** her kuralda (forbidden ve required) düzeltme yönü yazılıdır; `scripts/sinir.mjs` ihlalle birlikte basar, ajan neyi nereye taşıyacağını okur. `warn` düzeyindeki ihlaller listelenir ama kapıyı kırmaz.

Her kural kir/ senaryosuyla bilerek kırılıp kırmızı görülür (`betikler/kir/hono-workers.mimari.sh`).

## Değerlendirilen seçenekler

- **Mevcut araçla (dependency-cruiser) kural eklemek:** seçildi; kurallar zaten tek yapılandırmada, kapı betiği (`sinir.mjs`) hazır, ek bağımlılık yok.
- **Ayrı araç (Sheriff, ArchUnitTS, eslint-plugin-boundaries):** daha zengin ifade, ama ikinci araç, ikinci yapılandırma ve ayrı sıfır-modul hatası riski; kural 5 için de yine başka bir kontrol gerekir. Sheriff TypeScript 7'yi desteklemiyor ve barrel dosyasına dayanıyor.
- **`no-orphans` önce `warn`:** alternatif olarak uyarıyla başlamak. Hono iskeleti temiz olduğu için uyarı seviyesi kimsenin okumadığı çıktıya dönerdi; hata seçildi. Gerçek bir yetim ortaya çıkarsa düzeltme sil ya da bağla'dır, kuralı `warn`'a çekmek değil.
- **Şema denetimini `required` yerine yalnız testle yapmak:** rota testi şemasız bir `routes.ts`'i yakalamaz (hiç rota çağırmadan geçer); yapı kuralı rota eklenir eklenmez devreye girer.

## Sonuçlar

- \+ Kural 5 ve 8 insan gözüne ve test şansına bırakılmaz; düzeltme yönü hata iletisinde gelir.
- \+ Çözülemeyen import ve yetim modül sessiz yeşil olamaz.
- − `routes-zod-ister` zod'a bağlılığı denetler, şemanın her alanı kapsadığını değil; kapsama kontrolü kod incelemesindedir.
- − Yeni bir adaptör adlandırması (`d1-`, `bildirim`, `saglayici-` dışı) kural 8 kapsamına girmez: `ADAPTOR` kalıbı genişletilmelidir.

## Çıkış planı

Kurallar tek yapılandırma dosyasında; bir kural gürültülüyse ADR ile `warn`'a çekilir ya da silinir, araç değişmez.
