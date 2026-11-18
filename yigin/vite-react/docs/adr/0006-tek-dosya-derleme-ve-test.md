# 0006: Tek dosya derlemesi, Vitest ve tek Playwright duman testi

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Uygulamalar çevrimdışı dağıtılabilmeli (tek HTML dosyasını açmak yeter). Test çıtası: core hızlı birim testi, birkaç bileşen testi, bir uçtan uca duman testi.

## Karar

`vite-plugin-singlefile` yalnız `--mode tek` ile açılır (`dist-tek/`); normal `dist/` e2e'de `vite preview` ile sunulur. Test: Vitest (core node ortamında, bileşenler jsdom), Playwright ile duman, CSP (`build` ve `build:tek` için ihlal 0) ve axe testleri. Tek dosyada gömülü JS/CSS için CSP özetleri derleme sonrası yazılır (ADR 0008).

## Değerlendirilen seçenekler

- **Varsayılan: normal çok dosyalı build:** çevrimdışı dağıtımda dosya kopyası gerekir.
- **PWA/service worker:** karmaşık, ilk hedef değil.
- **Cypress/Jest:** Vite ile Vitest ve Playwright daha uyumlu.

## Sonuçlar

- \+ Tek dosya e-postayla ya da USB ile taşınır.
- − Tek dosyada büyük varlıklar HTML'i şişirir (RISKS.md).

## Çıkış planı

Eklenti kaldırılır, `build:tek` silinir.
