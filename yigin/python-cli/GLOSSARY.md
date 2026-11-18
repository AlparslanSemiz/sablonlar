# Sözlük

Kod, test ve belgede aynı ad kullanılır.

| Terim | Anlam |
|---|---|
| Özellik (feature) | `features/<ad>/` altındaki dikey dilim; kendi core, use case ve adaptörü vardır |
| Çekirdek (core) | Saf kurallar ve port tipleri; G/Ç import etmez |
| Port | Çekirdeğin ihtiyaç duyduğu arayüz (`NoteStore`); adaptör uygular |
| Adaptör | G/Ç yapan uygulama (`SqliteNoteStore`) |
| Kullanım durumu (use case) | Tek işlem yapan düz fonksiyon (`add_note`, `list_notes`) |
| Bağlama noktası | Bağımlılıkların birleştirildiği tek yer: `cli.py` |
| Not (Note) | Metin, kimlik ve UTC oluşturma zamanı olan kayıt |
| Göç (migration) | Numaralı SQL dosyası; açılışta sırayla ve bir kez uygulanır |
| Kapı | `make kontrol` içindeki bir denetim; gevşetilmez |
