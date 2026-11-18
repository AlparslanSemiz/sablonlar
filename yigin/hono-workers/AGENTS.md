# AGENTS.md

Bu repo Hono + Cloudflare Workers + D1 şablonudur. Bu dosyanın içeriği `CLAUDE.md` ile aynıdır.

## Komutlar

- `make kontrol` (= `npm run kontrol`): biome check, dosya uzunluğu, `tsc --noEmit`, dependency-cruiser, knip, vitest + kapsama. Commit/PR öncesi yeşil olmalı. CI aynı komutu çalıştırır.
- `npm run lint:duzelt`: biçim ve güvenli lint düzeltmeleri.
- `npm run db:yerel`: yerel D1'e göçleri uygular. `npm run dev`: yerel sunucu.
- `npm run mutasyon`: StrykerJS (haftalık CI; PR'ı kırmaz).
- Yeni ürün alanı: `docs/MIMARI.md` Adım 0; kararlar `docs/adr/`.

## 11 kural (özet)

1. Çekirdek (`core.ts`, `use-cases.ts`) hono, D1, fs, ağ import etmez.
2. Bağımlılık içe doğru akar: adaptörler çekirdeği import eder.
3. Port'u kullanan tanımlar (`LinkStore` core'da), adaptör uygular.
4. G/Ç (SQL, fetch) yalnız adaptör dosyalarında (`d1-store.ts`, `platform/`).
5. Girdi kenarda zod ile ayrıştırılır; değişmezleri çekirdek korur (Result döner).
6. Sınırdan düz veri geçer; satır ya da istek nesnesi geçmez.
7. İşlem başına bir kullanım durumu: düz fonksiyon, test birimi o.
8. Bağlama tek yerde: `src/index.ts`.
9. Özellikler birbirini import etmez; ortak kod `shared/`.
10. İş mantığı DB ve HTTP olmadan test edilir; kenarlar gerçek yerel D1 ile (DB mock'lanmaz).
11. Sınır kuralları CI'da derlemeyi kırar; kural gevşetilmez.

Klasörler: `src/features/<ad>/{core,use-cases,routes,d1-store}.ts` + testler, `src/shared/` (saf), `src/platform/` (adaptör), `migrations/` (yalnız ileri eklenir), `src/env.ts` (zod ile env doğrulama).

## Eşikler (ilk günden açık)

Dosya ≤ 300 satır (test hariç) · fonksiyon ≤ 50 satır · bilişsel karmaşıklık ≤ 15 · parametre ≤ 4 · iç içe girinti ≤ 3 (erken dönüş) · `any`/`@ts-ignore` yok · döngüsel bağımlılık 0 · core satır kapsaması ≥ %80 · core mutasyon puanı ≥ %60 (haftalık) · birim test süresi < 60 sn.

## Kapıyı asla gevşetme

Kapı kırılırsa kod düzeltilir. Eşik, biome/depcruise/knip/tsconfig kuralı, kapsama eşiği değiştirilmez; `biome-ignore`, `@ts-ignore`, `knip` istisnası, `.dependency-cruiser.cjs` muafiyeti ekleme. Eşik gerçekten yanlışsa ADR yaz ve sahibine sor; tek projede sessizce gevşetmek yasak.

## Ayrıca

- Beklenen hatalar `Result`, beklenmeyenler `AppError`/istisna; tek global yakalayıcı RFC 9457 `application/problem+json` döner.
- Loglar istek kimlikli JSON; kişisel veri (IP, kullanıcı ajanı, gövde, sorgu dizgisi) loglanmaz.
- Sır repoya girmez; yalnız `.dev.vars.example` / `.env.example`. Commit öncesi lefthook (biome + gitleaks) çalışır.
- Yeni terim `GLOSSARY.md`'ye; bilinçli kestirme `RISKS.md`'ye tarihli yazılır.
