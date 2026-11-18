# Sözlük

Kodda, testte ve belgede aynı ad kullanılır.

| Terim               | Anlam                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------- |
| Özellik (feature)   | `src/features/<ad>/` altında kendi core'u, kullanım durumları ve arayüzü olan dikey dilim |
| Core                | `core.ts`: saf kurallar, şemalar, port tipleri; React ve tarayıcı yok                     |
| Port                | Core'un ihtiyaç duyduğu arayüz (ör. `TaskStore`); core tanımlar, adaptör uygular          |
| Adaptör             | G/Ç yapan dosya (ör. `local-storage-store.ts`)                                            |
| Kullanım durumu     | `use-cases.ts` içinde tek işlemi yapan düz fonksiyon                                      |
| Bağlama noktası     | `src/app/compose.ts`: adaptörleri çekirdeğe bağlayan tek yer                              |
| Görev (Task)        | Başlığı olan, tamamlanabilir kayıt                                                        |
| Filtre              | `all`, `open` ya da `done`; `?filter=` URL parametresi                                    |
| Tek dosya derlemesi | `npm run build:tek` çıktısı: `dist-tek/index.html`                                        |
| Yedek               | `{ surum, gorevler }` biçimli JSON; depo ve dışa aktarma dosyası aynı biçimdir (`yedek.ts`) |
| Göç                 | Eski sürüm yedeğini güncel sürüme çeviren fonksiyon (`GOCLER` tablosu)                    |
| Karantina           | Okunamayan depo verisinin silinmeden `<anahtar>.karantina.<zaman>` anahtarına taşınması   |
| Seviye              | `prototip` ya da `urun`; hangi kapıların açık olduğunu belirler (ADR 0001)                |
