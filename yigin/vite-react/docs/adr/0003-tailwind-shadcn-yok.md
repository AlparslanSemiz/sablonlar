# 0003: Tailwind var, shadcn/ui yok

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Radar varsayılanı Tailwind + shadcn/ui. Şablonda iki form öğesi ve bir liste var; shadcn kopyalanan bileşenler, Radix bağımlılıkları ve CLI bakımı getirir (tek dosya derlemesi de büyür).

## Karar

Tailwind v4 kullanılır; shadcn/ui şablonda yoktur, bileşen gerektiren uygulama kendi içinde ekler.

## Değerlendirilen seçenekler

- **Varsayılan (radar): Tailwind + shadcn/ui:** şablon için gereksiz yük.
- **Yalnız Tailwind:** seçildi.
- **Düz CSS:** daha az bağımlılık, ama tutarlı tasarım dili için daha çok el işi.

## Sonuçlar

- \+ Az bağımlılık, küçük paket.
- − Hazır erişilebilir bileşenler (dialog, combobox) gerektiğinde uygulama shadcn ekler ve ADR yazar.

## Çıkış planı

Utility sınıfları bileşenlerde durur; shadcn sonradan eklenir.
