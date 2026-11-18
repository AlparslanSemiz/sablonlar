# 0004: Biome + dependency-cruiser + knip tek kontrol komutunda

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Kurallar yazılı kalırsa çürür (temiz-mimari kural 11). Kapılar ilk günden açık olmalı, eşikler `kod-kalitesi.md`'den gelir.

## Karar

Biçim+lint için Biome (bilişsel karmaşıklık ≤ 15, a11y, barrel yasağı, core'da tarayıcı global yasağı), sınır için dependency-cruiser, ölü kod için knip, dosya boyu için küçük betik; hepsi `npm run kontrol`.

## Değerlendirilen seçenekler

- **Varsayılan: Biome + dependency-cruiser (temiz-mimari.md):** seçildi.
- **ESLint + eslint-plugin-boundaries/import-x:** daha çok kural, ama ikinci araç ve yavaş; Biome kullanıldığı için yalnız dependency-cruiser.

## Sonuçlar

- \+ Hızlı, az araç; her kural kırılan örnekle denendi.
- − Fonksiyon uzunluğu, parametre sayısı, girinti için otomatik kapı yok (RISKS.md).

## Çıkış planı

Kapılar bağımsız betikler; biri değişirse yalnız ilgili script ve CI adımı güncellenir.
