# 0006: İmleçli sayfalama ve POST idempotency anahtarı

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

`GET /v1/links` yalnız `limit` alıyordu: ikinci sayfa yoktu. `POST /v1/links` ağ hatasında istemci yeniden denerse ikinci kayıt oluşuyordu (özel kodsuz istekte iki ayrı kod). İkisi de örnek özellikte gösterilmeli; her ürün kopyalayacak.

## Karar

**Sayfalama.** `GET /v1/links?limit&cursor`. Sıralama `created_at DESC, id DESC` (id eşitliği bozar, kayıt kaybolmaz). İmleç opak: son kaydın `[createdAt, id]` çifti base64url(JSON). Store `limit + 1` kayıt okur; fazlası varsa `nextCursor` üretilir, yoksa `null`. `limit` üst sınırı (100) zod şemasında. Bozuk imleç (`invalid-cursor`) 400 problem+json; imleç şema sınırı dışındaysa (boş, > 512) zod 422. OFFSET kullanılmaz (sayfa kayması ve maliyet). `0003` göçü `(created_at DESC, id DESC)` dizinini ekler, öncekini kaldırır.

**Idempotency.** İsteğe bağlı `Idempotency-Key` başlığı (1-255 yazdırılabilir ASCII; aksi 422).

- Anahtar istek yoluyla kapsamlanır: kayıt anahtarı `(scope, key)`, `scope` = yol.
- Aynı anahtar + aynı gövde: ilk yanıt (201, aynı kayıt) döner, ikinci kayıt oluşmaz.
- Aynı anahtar + farklı gövde (`url` ya da `code` farkı, SHA-256 parmak izi ile): 409 `idempotency-conflict`.
- Kayıtlar 24 saat canlı (`expires_at`, `IDEMPOTENCY_TTL_MS`); süresi dolan okunurken yok sayılır, aynı anahtarla yeni yazımda silinip değiştirilir.
- Yalnız başarılı oluşturma anahtar yazar; doğrulama hatası ve kod çakışması (409) anahtarı tüketmez, düzeltilmiş istek aynı anahtarla gelebilir.
- Saklama D1 `idempotency_keys` (`0002`). Kayıt ve anahtar tek `batch`'te (tek işlem) yazılır: yarım anahtar kalmaz. Aynı anahtarla eşzamanlı iki istekte ikincisinin eklemesi, canlı anahtar koşuluyla engellenir ve ikinci istek kazananın kaydını okuyup döner (testli).

Çekirdek (`core.ts`, `use-cases.ts`) saf kalır; SQL yalnız `d1-store.ts`'te. Port'a `findIdempotency` eklendi, `insert` isteğe bağlı anahtar aldı.

## Değerlendirilen seçenekler

- **OFFSET sayfalama:** Basit ama eşzamanlı eklemede satır atlar/tekrarlar. Reddedildi.
- **Şifreli/imzalı imleç:** İmleç yalnız konumdur, yetki taşımaz; imza gereksiz. İçeriğine güvenilmediği şema açıklamasında yazılı (her imleç doğrulanır).
- **Anahtarı önce yazıp (rezervasyon) sonra kaydı eklemek:** Hata yolunda rezervasyon silmek gerekir, yarım durum riski. Tek batch daha basit.
- **Parmak iziyle yerine ham gövdeyi saklamak:** Gövde sınırsız olabilir; özet sabit boyutlu.
- **Yanıtı olduğu gibi (JSON) saklamak:** Kaydı `links`'ten okumak tek doğruluk kaynağı bırakır, kopya bayatlamaz.

## Sonuçlar

- \+ İstemci güvenle yeniden dener; listeleme kararlı ve ucuz; çift kayıt yolu kapalı.
- \- Süresi dolan anahtar satırları, aynı anahtar yeniden gelmedikçe tabloda kalır. Üründe yük artarsa `DELETE FROM idempotency_keys WHERE expires_at <= ?` için zamanlanmış (cron) bir iş eklenir (`expires_at` dizinli).
- \- Parmak izi `url` ve `code` içindendir; yeni gövde alanı eklenince `fingerprintOf` güncellenmelidir (test ham değeri sabitler).
- \- Aynı anahtarla 24 saat içinde yeniden gönderim her zaman 201 döner (orijinal durum kodu saklanmaz); tek başarı yolu 201 olduğu için yeterli.

## Çıkış planı (2Y)

Sayfalama sözleşmesi (`items`, `nextCursor`) ve başlık adı dış sözleşmedir; imleç biçimi opak olduğundan istemciyi bozmadan değişir. Saklama başka bir depoya taşınırsa yalnız `d1-store.ts` ve `LinkStore` uygulaması değişir.
