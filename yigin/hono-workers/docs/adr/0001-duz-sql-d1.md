# 0001: ORM yok, düz SQL (D1 hazırlanmış sorgular)

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Şablonun veri katmanı seçilmeli. Radar varsayılanı "Drizzle ya da düz SQL". Temiz mimari yalnız adaptör dosyasında SQL'e izin verir (kural 4) ve ORM değiştirilebilirliği YAGNI sayılır. Şemanın tek kaynağı göç dosyalarıdır (`migrations/`).

## Karar

Veri erişimi her özelliğin `d1-store.ts` dosyasında, D1 `prepare().bind()` ile düz SQL olarak yazılır; ORM kullanılmaz.

## Değerlendirilen seçenekler

- **Varsayılan (radar): Drizzle.** Tip güvenli sorgu ve şema üretimi iyi; ama ikinci bir şema kaynağı (TS şeması) ile göç dosyaları arasında kayma riski, ek bağımlılık ve sürüm yükü var. Şablondaki sorgular birkaç satır.
- **Düz SQL (seçilen):** Sıfır bağımlılık, göç dosyası tek doğruluk kaynağı, D1'e doğrudan hakim. Eksi: satır tipleri elle yazılır; adaptör testi gerçek D1 ile bunu yakalar.

## Sonuçlar

- \+ Bağımlılık yok, öğrenme yükü yok, adaptör küçük ve okunur.
- − Sorgu sayısı artınca satır eşleme tekrarı çıkar. Üçüncü tekrarda ortak yardımcı `platform/`'a çıkarılır.

## Çıkış planı (1Y)

Port (`LinkStore`) çekirdekte durduğu için yalnız `d1-store.ts` dosyaları yeniden yazılır; Drizzle Kit mevcut göçleri `introspect` ile okuyabilir. Özellik başına yarım gün.
