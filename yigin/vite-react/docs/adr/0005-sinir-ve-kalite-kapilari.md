# 0005: Biome + dependency-cruiser + knip tek kontrol komutunda

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Kurallar yazılı kalırsa çürür (temiz-mimari kural 11). Kapılar ilk günden açık olmalı, eşikler `kod-kalitesi.md`'den gelir.

## Karar

Biçim+lint için Biome (fonksiyon ≤ 50 satır, parametre ≤ 4, bilişsel karmaşıklık ≤ 15 hata düzeyinde; a11y, barrel yasağı, core'da tarayıcı global yasağı), sınır için dependency-cruiser (`scripts/sinir.mjs`: taranan modül sayısı 0 ise kapı kırılır), ölü kod için knip, dosya uzunluğu için `scripts/dosya-uzunlugu.mjs`; hepsi `npm run kontrol`. Biome tabanı, sınır ve uzunluk betikleri şablonun `ortak/` klasöründen gelir (iki TS yığını aynı kuralları kullanır); elle kopya tutulmaz. Hangi kapıların açık olduğu seviyeye bağlıdır (ADR 0001).

## Değerlendirilen seçenekler

- **Varsayılan: Biome + dependency-cruiser (temiz-mimari.md):** seçildi.
- **ESLint + eslint-plugin-boundaries/import-x:** daha çok kural, ama ikinci araç ve yavaş; Biome kullanıldığı için yalnız dependency-cruiser.

## Sonuçlar

- \+ Hızlı, az araç; her kural kırılan örnekle denendi (üretim betiği sınır, karmaşıklık, uzunluk, parametre ve 0 modül kapılarını bilerek kırar).
- − İç içe girinti (≤ 3) için otomatik kapı yok (RISKS.md).
- − Markdown dosyaları Biome kapsamı dışındadır (`!**/*.md`): belgeler şablondan üretilir (tablo hizası seviyeye göre değişir), biçimlendirme kapısı kod kalitesi sağlamaz.

## Çıkış planı

Kapılar bağımsız betikler; biri değişirse yalnız ilgili script ve CI adımı güncellenir.
