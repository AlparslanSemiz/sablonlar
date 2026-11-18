# AGENTS.md

Çevrimdışı çalışan Vite + React uygulaması. Yanıtlar ve belgeler Türkçe.

## Komutlar

- `npm run kontrol` (ya da `make kontrol`): biome, tsc, dosya boyu, depcruise, knip, vitest + kapsama, build, build:tek. Her değişiklikten sonra çalıştır; CI aynısını çalıştırır.
- `npm run e2e`: Playwright duman testi (CI'da da çalışır).
- `npm run lint:fix`: biçim ve otomatik düzeltmeler.
- `npm run mutasyon`: StrykerJS, haftalık CI.

## 11 kural (özet; tam metin `~/.claude/skills/mimari/temiz-mimari.md`)

1. Çekirdek (core.ts) dışarıyı bilmez: React, DOM, depolama yok.
2. Bağımlılık içe akar: app → features → shared.
3. Port'u kullanan tanımlar (`TaskStore` core.ts'de).
4. G/Ç yalnız adaptörde (`*-store.ts`).
5. Girdi kenarda zod ile ayrıştırılır; değişmezleri core korur.
6. Sınırdan düz veri geçer.
7. İşlem başına bir kullanım durumu (use-cases.ts, düz fonksiyon).
8. Bağlama tek yerde: `src/app/compose.ts`.
9. Özellikler birbirini import etmez; ortak kod `shared/`.
10. İş mantığı tarayıcısız test edilir (core testleri node ortamında).
11. Sınır kuralları CI'da derlemeyi kırar.

Barrel dosyası (`index.ts` ile toplu dışa aktarım) yok.

## Eşikler (ilk günden açık)

Dosya ≤ 300 satır (`scripts/dosya-boyu.mjs`); fonksiyon ≤ 50 satır ve parametre ≤ 4, iç içe girinti ≤ 3 (inceleme; Biome'da karşılığı yok, bkz. RISKS.md); bilişsel karmaşıklık ≤ 15 (Biome); `any`, `@ts-ignore` yok; döngü 0 (depcruise); core kapsaması ≥ %80 (vitest eşiği); mutasyon ≥ %60 (haftalık).

## Kapıyı asla gevşetme

Bir kapı kırılırsa kodu düzelt; eşiği, kuralı, `biome.json`, `.dependency-cruiser.cjs`, `knip.json`, `tsconfig.json` sıkılığını ya da kapsama eşiğini gevşetme, `biome-ignore` ya da `depcruise` istisnası ekleme. Eşik gerçekten yanlışsa ADR yaz.

## Diğer

- Tip tek kaynağı zod şemasıdır (`z.infer`); aynı tipi elle ikinci kez yazma.
- Dışarıdan gelen her şey (localStorage, dosya, URL parametresi) zod ile ayrıştırılır.
- Kullanıcıya görünen metin `src/shared/tr.json` + `en.json` içindedir; koda gömme.
- Alan terimleri `GLOSSARY.md`; bilinçli kestirmeler `RISKS.md`; 1Y kararlar `docs/adr/`.
- Sır, token, kişisel bilgi repoya girmez (gitleaks).
