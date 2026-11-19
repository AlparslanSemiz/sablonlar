-- Yerel geliştirme tohumu: `npm run db:tohum` (yalnız --local). Uzak veritabanına uygulanmaz.
-- INSERT OR IGNORE: iki kez çalıştırmak güvenli. Şemaya uyumu src/db/sema.test.ts denetler.
INSERT OR IGNORE INTO links (id, code, url, created_at) VALUES
  ('0190a000-0000-7000-8000-000000000001', 'ornek', 'https://example.com/', '2026-01-01T00:00:00.000Z'),
  ('0190a000-0000-7000-8000-000000000002', 'belge', 'https://example.com/belge', '2026-01-02T00:00:00.000Z');
