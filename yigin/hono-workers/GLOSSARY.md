# Sözlük

Kod, test ve belgede aynı ad kullanılır. Yeni terim buraya eklenir.

| Terim                       | Anlam                                                                         |
| --------------------------- | ----------------------------------------------------------------------------- |
| Link                        | Kısa kod ile hedef adres eşi (örnek özellikteki ana kavram).                  |
| Kod (`code`)                | Link'in kısa tanımlayıcısı; 3-32 karakter `A-Za-z0-9_-`, benzersiz.           |
| Hedef adres (`url`)         | Kısa kodun işaret ettiği http/https adresi; kullanıcı bilgisi içermez.        |
| Özellik (feature)           | `src/features/<ad>/` altındaki dikey dilim; diğer özelliklerden bağımsız.     |
| Core                        | Özelliğin saf kuralları ve port tipleri (`core.ts`).                          |
| Port                        | Çekirdeğin ihtiyaç duyduğu arayüz (`LinkStore`); adaptör uygular.             |
| Adaptör                     | Dış dünyayla konuşan kod (`d1-store.ts`, `platform/`).                        |
| Kullanım durumu (use case)  | Tek işlemi yapan düz fonksiyon (`createLink`).                                |
| Kapı                        | CI'da derlemeyi kıran otomatik denetim (biome, tsc, depcruise, knip, vitest). |
| Problem                     | RFC 9457 hata gövdesi (`application/problem+json`).                           |
| İstek kimliği (`requestId`) | Her isteğe verilen kimlik; yanıt başlığında ve logda.                         |
| İmleç (`cursor`)            | Sayfalamada konum: son kaydın (`createdAt`, `id`) çiftinin opak base64url'ü.  |
| Sayfa (`Page`)              | `items` + `nextCursor` (son sayfada `null`); sıralama `created_at`, `id`.     |
| Idempotency-Key             | POST başlığı; aynı anahtar+yol+gövde ilk yanıtı döner, farklı gövde 409.      |
| Anahtar kapsamı (`scope`)   | Idempotency-Key'in geçerli olduğu istek yolu; aynı anahtar başka yolda ayrı.  |
| Parmak izi (`fingerprint`)  | İstek gövdesinin SHA-256 özeti; anahtar çakışmasını (409) bununla ayırır.     |
| Anahtar TTL'i               | Anahtar kaydı 24 saat canlıdır (`expires_at`); dolanlar yok sayılır.          |
