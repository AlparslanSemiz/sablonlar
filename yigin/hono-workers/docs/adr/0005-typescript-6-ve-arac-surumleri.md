# 0005: TypeScript 6'da kal (dependency-cruiser TS 7.0'ı desteklemiyor)

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

npm'de TypeScript `latest` 7.0.2 (yerel derleyici). dependency-cruiser 18.8.0 yalnız `<7.0.0 || >=7.1.0` destekliyor; 7.0 ile TS kaynaklarını eksik taradığı için sınır kapısı sessizce zayıflıyor.

## Karar

`typescript@^6` kullanılır. Sınır kapısı yanlış yeşil vermesin diye derleyici sürümü araçla uyumlu tutulur. Sabitleme üç yığında aynıdır (`^6`); Dependabot (`.github/dependabot.yml`) yalnız `typescript` için major güncellemeyi yok sayar, geri kalan her bağımlılık ve minor/patch güncellemesi açıktır. Çıkışta bu ignore satırı da kaldırılır.

## Değerlendirilen seçenekler

- **Varsayılan (son sürüm, TS 7.0):** Kapı eksik tarar; kabul edilemez.
- **TS 6 (seçilen):** Tüm araçlar çalışır.
- **Sınırı başka araçla yapmak:** Gereksiz; sorun geçici.

## Sonuçlar

- \+ Tüm kapılar tam çalışır.
- − TS 7'nin hız kazancı beklenir. `RISKS.md`'de izleniyor.

## Çıkış planı (2Y)

dependency-cruiser TS 7.1 desteğiyle çıkınca `typescript@^7.1`'e geçilir ve `npm run kontrol` yeşilse birleştirilir.
