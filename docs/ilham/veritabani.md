# İlham: `veritabani` profili (hono-workers D1 + Drizzle, python-cli SQLite + SQLAlchemy 2 + Alembic)

Tarih: 2026-11-19. Yıldız, son push ve lisans GitHub REST API'sinden (`stargazers_count`,
`pushed_at`, `license.spdx_id`) o gün okundu. K27: lisanssız (NONE) ya da NC depolardan yalnız fikir
alınır, kod alınmaz. Bu profilde hiçbir depodan kod kopyalanmadı; aşağıdakiler fikir kaynağıdır.

## Aday depolar

| Depo | Yıldız | Son push | Lisans | Alınan fikir |
|---|---|---|---|---|
| [cloudflare/templates](https://github.com/cloudflare/templates/tree/main/d1-template) (`d1-template`) | 2179 | 2026-11-18 | MIT | Resmî en küçük düzen: düz `migrations/` + `wrangler d1 migrations apply`; şablonumuzun göç düzeni bununla aynı kaldı. |
| [johanguse/cloudflare-fullstack-boilerplate](https://github.com/johanguse/cloudflare-fullstack-boilerplate) | 38 | 2026-11-04 | MIT | Hono + D1 + Drizzle; ortam başına göç komutu, deploy'dan önce göç, PR'da şema denetimi, vitest-pool-workers. |
| [zpg6/better-auth-cloudflare](https://github.com/zpg6/better-auth-cloudflare) | 601 | 2026-10-12 | MIT | D1 + Drizzle şemasından üretilen göçler; şema dosyası tek kaynak. |
| [aidenwallis/kysely-d1](https://github.com/aidenwallis/kysely-d1) | 339 | 2025-04-19 | MIT | Kysely D1 diyalekti (ORM'siz seçenek); ~19 aydır push yok, seçilmedi (ADR 0012). |
| [yusukebe/cloudflare-d1-drizzle-honox-starter](https://github.com/yusukebe/cloudflare-d1-drizzle-honox-starter) | 64 | 2024-04-18 | NONE | Yalnız fikir (lisans yok): HonoX + D1 + Drizzle en küçük kurulum. |
| [naserdehghan/workers-d1-hono-drizzle-template](https://github.com/naserdehghan/workers-d1-hono-drizzle-template) | 28 | 2025-05-16 | NONE | Yalnız fikir (lisans yok). |
| [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) | 46292 | 2026-11-16 | MIT | Alembic `env.py` uygulama metadata'sına bağlı; göç açılış (prestart) adımında. |
| [s3rius/FastAPI-template](https://github.com/s3rius/FastAPI-template) | 2836 | 2026-05-05 | MIT | Veritabanı ve göç seçmeli (`--migrations`): profil olarak açılıp kapanan katman fikri. |
| [modern-python/fastapi-sqlalchemy-template](https://github.com/modern-python/fastapi-sqlalchemy-template) | 219 | 2026-11-11 | MIT | SQLAlchemy 2 + Alembic, testte gerçek veritabanı. |

Bakılmayan/dışlanan: Aeternalis-Ingenium/FastAPI-Backend-Template (GPL-3.0, kod alınmaz). SQLite +
SQLAlchemy 2 + Alembic **CLI** şablonu bulunamadı; Python adaylarının hepsi FastAPI/Postgres odaklı,
yalnız Alembic `env.py` ve test kalıbı alındı.

## Resmî belgelerden bulgular

### Cloudflare D1

- Ücretsiz kota ([Pricing](https://developers.cloudflare.com/d1/platform/pricing/)): okunan satır
  "5 million / day", yazılan satır "100,000 / day", depolama "5 GB (total)"; günlük sınırlar
  "00:00 UTC"de sıfırlanır.
- Sınırlar ([Limits](https://developers.cloudflare.com/d1/platform/limits/)): veritabanı sayısı
  "Free: 10"; en büyük veritabanı "10 GB (Workers Paid) / 500 MB (Free)"; çağrı başına sorgu
  "1000 (Workers Paid) / 50 (Free)"; Time Travel süresi "30 days (Workers Paid) / 7 days (Free)".
- Jurisdiction ve location hint farkı ([Data location](https://developers.cloudflare.com/d1/configuration/data-location/)):
  - Location hint: "Providing a location hint does not guarantee that D1 runs in your preferred
    location." D1 tercihe "the nearest possible location (by latency)" çalışır.
  - Jurisdiction: "The jurisdiction constraint only controls where the database itself runs and
    persists data." ve "Jurisdictions can only be set on database creation and cannot be added or
    updated after the database exists." Örnek: `npx wrangler@latest d1 create db-with-jurisdiction --jurisdiction=eu`.
  - Sonuç: AB veri yerleşimi için `--jurisdiction eu` (oluştururken, geri dönüşsüz); `--location weur`
    yalnız gecikme ipucudur. Şablonun `wrangler.jsonc` yorumu zaten `--jurisdiction eu` der.
- Time Travel ([Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)):
  `wrangler d1 time-travel info|restore --timestamp|--bookmark`; geri yükleme "is a *destructive*
  operation, and overwrites the database in place", "In-flight queries and transactions will be cancelled."
- Dışa aktarma ([Import/export](https://developers.cloudflare.com/d1/best-practices/import-export-data/)):
  `wrangler d1 export --remote|--local --output <dosya>` (`--no-data`, `--no-schema`, `--table`);
  "A running export will block other database requests." ve "Export is not supported for virtual tables".
- Göçler ([Migrations](https://developers.cloudflare.com/d1/reference/migrations/)): "Each migration is
  stored as an `.sql` file in your `migrations` folder"; uygulananlar "`d1_migrations` table"da.
  Belge yalnız create/list/apply listeler; down göçü yok. Yeni `migrations_pattern` alanı (ör.
  `"migrations/*/migration.sql"`) klasörlü (Drizzle 1.0 tarzı) düzeni okur.

### Drizzle

- [Upgrade to v1](https://orm.drizzle.team/docs/upgrade-v1): "snapshots move to a DDL-based format and
  `meta/_journal.json` is removed"; "Each migration gets its own folder". npm'de `latest` hâlâ
  drizzle-orm 0.45.4 / drizzle-kit 0.31.11, 1.0 `rc`/`beta`. Bu yüzden profil drizzle-kit
  kullanmıyor; göç `wrangler d1 migrations` ile, şema eşitliği kendi testimizle (ADR 0012).
- [Connect Cloudflare D1](https://orm.drizzle.team/docs/connect-cloudflare-d1): `import { drizzle } from 'drizzle-orm/d1'`, `drizzle(env.DB)`.

### Alembic

- [`alembic check`](https://alembic.sqlalchemy.org/en/latest/autogenerate.html): "Added in version
  1.9.0"; autogenerate ile aynı süreci dosya yazmadan koşar, fark varsa hata koduyla döner.
- [Batch](https://alembic.sqlalchemy.org/en/latest/batch.html): SQLite "has almost no support for the
  ALTER statement"; `render_as_batch=True` "safe to use in all cases".

## Seçimler (özet)

- hono-workers: Drizzle ORM 0.45 (tip + sorgu) + `wrangler d1 migrations` (elle SQL) + node:sqlite
  eşitlik testi; ileri-only; `wrangler d1 export` yedeği; Time Travel notu. Gerekçe: ADR 0012.
- python-cli: SQLAlchemy 2.1 + Alembic 1.20 (`alembic check` kapısı, `render_as_batch`); ileri-only;
  SQLite çevrimiçi yedek API'si. Gerekçe: ADR 0013.
