# 0002: Vite + React + TypeScript (sıkı) arayüz yığını

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Çevrimdışı çalışan, sunucusuz web uygulamaları için tekrar kullanılacak başlangıç noktası gerekiyor. SEO ve SSR yok. Radar varsayılanı Vite + React.

## Karar

Vite + React + TypeScript (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`) kullanılır.

## Değerlendirilen seçenekler

- **Varsayılan (radar): Vite + React:** seçildi.
- **Astro:** içerik siteleri için; etkileşimli uygulamada gereksiz.
- **Next.js:** SSR gerekmiyor, yenilik jetonu ister.

## Sonuçlar

- \+ Hızlı geliştirme döngüsü, tek dosya derlemesi mümkün.
- − Yönlendirme ve veri çekme kütüphaneleri gerekirse ayrıca eklenir.

## Çıkış planı

Core'lar React'siz olduğundan arayüz katmanı değiştirilirse yalnız `components/` yeniden yazılır.
