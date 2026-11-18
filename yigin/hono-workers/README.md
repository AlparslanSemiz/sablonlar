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

## Güvenlik kenarı

`src/index.ts` ara katmanları şu sırayla bağlar: istek kimliği + env doğrulaması → güvenlik başlıkları ve CORS → hız sınırı.
Ayrıntı ve gerekçe: `docs/adr/0005-guvenlik-kenari-ve-uuidv7.md`.

- **CORS:** yalnız `ALLOWED_ORIGIN` (tek köken, ör. `https://urun.example.com`). Boşsa hiçbir köken izin almaz.
- **Hız sınırı:** `RATE_LIMITER` bağlaması (`wrangler.jsonc` `ratelimits`). Yerelde bağlama yoksa istek geçer ve uyarı loglanır;
  `staging`/`production`'da bağlama yoksa 503 döner. Aşılınca 429 `application/problem+json` + `Retry-After`.
- **Yetki:** `src/shared/authorize.ts` tek merkezi fonksiyon; varsayılan olarak reddeder. Route'lara satır içi rol kontrolü yazma.
- **Kimlik:** kayıt kimlikleri UUIDv7 (`src/shared/ids.ts`).

## Ortamlar

`wrangler.jsonc` üst düzeyi yerel/test içindir; `vars`, `d1_databases` ve `ratelimits` ortamlara kalıtılmaz, bu yüzden
`env.staging` ve `env.production` bloklarında ayrı ayrı yazılıdır. Yerelde `cp .dev.vars.example .dev.vars`
(`ENVIRONMENT=development`). Deploy her zaman `npx wrangler deploy --env staging|production`.
Gözlem (`observability`) açık: Cloudflare panelinde Workers Logs.

## Veri yeri ve yedek (D1)

- **AB konumu:** veritabanı yalnız oluşturulurken jurisdiction ile AB'ye sabitlenir, sonradan değişmez:
  `npx wrangler d1 create <ad> --jurisdiction eu`. Her ortam (staging, production) için ayrı veritabanı aç.
- **Yedek:** D1 Time Travel son 30 güne kadar belirli ana geri dönmeyi sağlar
  (`npx wrangler d1 time-travel info <ad>`, `... restore <ad> --timestamp=<an>`). Bu yedek Cloudflare hesabına bağlıdır;
  buna ek olarak haftalık dışa aktarım al ve hesap dışında sakla:
  `npx wrangler d1 export <ad> --remote --output=yedek-$(date +%F).sql` (zamanlı iş olarak kur).
  Canlıya çıkmadan önce bir yedeği boş bir veritabanına geri yükleyip dene.

## Belgeler

`AGENTS.md` (kurallar ve eşikler), `docs/MIMARI.md`, `docs/adr/`, `GLOSSARY.md`, `RISKS.md`.
Deploy işi `.github/workflows/ci.yml` içinde kapalıdır; açma adımları orada yazıyor.
