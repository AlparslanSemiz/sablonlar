# sablon-hono-workers

Web/API ürünleri için GitHub şablon reposu: TypeScript (sıkı) + Hono + Cloudflare Workers + D1.
Temiz mimari sınırları, kod kalitesi kapıları ve CI ilk commit'ten hazırdır.

## Yeni ürün nasıl başlar

1. GitHub'da "Use this template" ile yeni repo aç.
2. `package.json` ve `wrangler.jsonc` içindeki `name` alanlarını ürün adıyla değiştir.
3. `npx wrangler d1 create <ad>` çalıştır, çıkan kimliği `wrangler.jsonc` içindeki `database_id`'ye yaz.
4. `cp .dev.vars.example .dev.vars`; `npm ci`; `make kontrol` yeşil olmalı.
5. `docs/MIMARI.md` içindeki Adım 0 (ürün profili) alanlarını doldur; sapma varsa `docs/adr/`'ye ADR ekle.
6. Örnek özellik `src/features/links/` yeni özelliğin kalıbıdır: kopyala, yeniden adlandır; ürüne gerekmiyorsa sil
   (migrations/0001 ve `src/index.ts` içindeki bağlamayla birlikte).
7. `LICENSE` ve `docs/adr/` içindeki şablon kararlarını ürüne göre gözden geçir.

## Komutlar

| Komut                                | Ne yapar                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------ |
| `make kontrol` (= `npm run kontrol`) | biome, dosya uzunluğu, tsc, dependency-cruiser, knip, vitest (+ kapsama) |
| `npm run dev`                        | `wrangler dev` (önce `npm run db:yerel`)                                 |
| `npm run lint:duzelt`                | biome ile biçim ve güvenli düzeltmeler                                   |
| `npm run mutasyon`                   | StrykerJS, `features/*/core.ts` (haftalık CI işi de bunu çalıştırır)     |

Sözleşme: çalışırken `/openapi.json`. Hata biçimi: RFC 9457 (`application/problem+json`).

## Belgeler

`AGENTS.md` (kurallar ve eşikler), `docs/MIMARI.md`, `docs/adr/`, `GLOSSARY.md`, `RISKS.md`.
Deploy işi `.github/workflows/ci.yml` içinde kapalıdır; açma adımları orada yazıyor.
