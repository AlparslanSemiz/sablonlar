# 0003: Yerel kalıcılık port arkasında (localStorage adaptörü)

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
- − Bozuk veri artık boş sayılıp üzerine yazılmaz: karantinaya alınır ve bildirilir; yedek paneli eklendi (ADR 0008).

## Çıkış planı (1Y)

Yeni adaptör yazılır, ilk açılışta eski anahtardan okuyup yeni depoya taşıyan tek seferlik göç eklenir; anahtar sürümlüdür (`<ad>.tasks.v1`). Yarım gün.

Not: şablondan yeni üretilen ürünlerde şablonun eski sabit anahtarına ait veri yoktur; anahtar üretimde sorulan ada bağlıdır ve eski anahtardan göç yazılmamıştır (ADR 0008).
