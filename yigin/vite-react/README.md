# sablon-vite-react

Tamamen tarayıcıda çalışan (çevrimdışı/masaüstü tarzı) web uygulamaları için GitHub şablon reposu.
Vite + React + TypeScript (sıkı), Tailwind, zod. İstenirse tek bir HTML dosyasına derlenir.

## Kullanım

1. "Use this template" ile yeni repo oluştur.
2. `make kur` (bağımlılıklar + commit kancası; `gitleaks` kurulu olmalı).
3. `docs/MIMARI.md` içindeki "Adım 0" tablosunu doldur; `package.json` adını ve `index.html` başlığını değiştir.
4. `src/features/tasks/` örnek özelliktir: kendi özelliğine kopyala, sonra sil.

## Komutlar

| Komut                              | Ne yapar                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`                      | Geliştirme sunucusu                                                          |
| `npm run kontrol` (`make kontrol`) | biome, tsc, dosya boyu, depcruise, knip, vitest (+kapsama), build, build:tek |
| `npm run e2e`                      | Playwright duman testi (ilk seferde `npx playwright install chromium`)       |
| `npm run build:tek`                | `dist-tek/index.html`: tek dosya                                             |
| `npm run mutasyon`                 | StrykerJS (haftalık CI, PR'ı kırmaz)                                         |

## Düzen

`src/app/` (bağlama) → `src/features/<ad>/` (core.ts saf, use-cases.ts, adaptör, components/) → `src/shared/`.
Ayrıntı: `docs/MIMARI.md`, kararlar: `docs/adr/`, kurallar ve eşikler: `AGENTS.md`.

## Dil

Metinler `src/shared/tr.json` ve `en.json` içindedir. Varsayılan Türkçe; `?lang=en` İngilizce.

Lisans: MIT.
