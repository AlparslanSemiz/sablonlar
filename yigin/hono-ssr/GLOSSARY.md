# Sözlük

Kod, test ve belgede aynı ad kullanılır. Yeni terim buraya eklenir.

| Terim                       | Anlam                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------- |
| Kullanıcı (`Kullanici`)     | E-posta + parola özeti olan hesap; e-posta küçük harfle saklanır.                     |
| Parola özeti                | `pbkdf2-sha256$<tekrar>$<tuz>$<özet>`; düz parola hiçbir yerde tutulmaz.               |
| Belirteç (`belirtec`)       | Çerezdeki 32 baytlık rastgele oturum değeri (base64url).                               |
| Oturum (`Oturum`)           | D1'deki kayıt; kimliği belirtecin SHA-256 özetidir, `sonKullanma` Unix ms.             |
| Kayan süre                  | Ömrünün yarısı geçen oturumun süresi kullanıldıkça yenilenir.                         |
| Not (`Not`)                 | Örnek özellikteki ana kavram: kullanıcının kendi kısa metni.                          |
| Özellik (feature)           | `src/features/<ad>/` altındaki dikey dilim; diğer özelliklerden bağımsız.              |
| Core                        | Özelliğin saf kuralları ve port tipleri (`core.ts`).                                  |
| Port                        | Çekirdeğin ihtiyaç duyduğu arayüz (`HesapDeposu`, `Kripto`); adaptör uygular.          |
| Adaptör                     | Dış dünyayla konuşan kod (`d1-depo.ts`, `kripto-webcrypto.ts`, `platform/`).           |
| Görünüm (`sayfalar.tsx`)    | Düz veriyi HTML'e çeviren saf JSX bileşenleri.                                         |
| PRG                         | Post/Redirect/Get: başarılı form gönderimi 303 ile GET sayfasına yönlenir.            |
| Kapı                        | CI'da derlemeyi kıran otomatik denetim (biome, tsc, depcruise, knip, vitest, e2e).    |
| İstek kimliği (`requestId`) | Her isteğe verilen kimlik; yanıt başlığında ve logda.                                  |
