# 0002: Yerel kalıcılık port arkasında (localStorage adaptörü)

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Uygulama tamamen tarayıcıda çalışır; veri cihazda kalır. Depolama motoru ileride (boyut, sorgu ihtiyacı) değişebilir; core bundan etkilenmemeli.

## Karar

Core'da asenkron `TaskStore` portu tanımlanır; ilk adaptör localStorage'dır ve okunan veri zod ile ayrıştırılır.

## Değerlendirilen seçenekler

- **Varsayılan (radar): çevrimiçi + önbellek:** sunucusuz hedefte uygulanamaz.
- **Doğrudan localStorage çağrıları:** basit, ama core tarayıcıya bağlanır, test zorlaşır.
- **IndexedDB ilk günden:** kota ve sorgu avantajı var, şablon için aşırı; port sayesinde sonradan eklenir.

## Sonuçlar

- \+ Core node'da test edilir; depo değişimi tek dosya.
- \+ Port asenkron olduğu için IndexedDB'ye geçişte arayüz değişmez.
- − Bozuk veri boş sayılır (RISKS.md).

## Çıkış planı (1Y)

Yeni adaptör yazılır, ilk açılışta eski anahtardan okuyup yeni depoya taşıyan tek seferlik göç eklenir; anahtar sürümlüdür (`.v1`). Yarım gün.
