# 0004: Düz SQL ile D1 (AB) ve gerçek D1'e karşı kenar testleri

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Veri ilişkiseldir (kullanıcı, oturum, not). D1 ücretsiz katmanda yeterlidir; konum (`--jurisdiction eu`)
yalnız oluştururken seçilir.

## Karar

ORM yok: SQL yalnız `features/*/d1-depo.ts` adaptörlerindedir, satırlar çekirdek tiplerine çevrilir.
Şema `migrations/` altında yalnız ileri eklenir. Kenar testleri (`routes.test.tsx`, `*.workers.test.ts`,
`index.test.tsx`) `@cloudflare/vitest-plugin` ile gerçek workerd ve yerel D1'e karşı koşar; göçler her test
dosyasından önce uygulanır, veritabanı mock'lanmaz. Hız sınırı bağlaması da yereldir ve gerçekten sayar.

## Değerlendirilen seçenekler

- **Drizzle ORM:** tip güvenli sorgu; ek bağımlılık ve şema iki yerde. Tablo sayısı büyürse yeniden bakılır.
- **Düz SQL:** seçildi (`hono-workers` ile aynı).

## Sonuçlar

- \+ Sorgular açık, adaptör küçük; testler gerçek davranışı sınar.
- − Sütun adı değişikliği derleyicide değil testte yakalanır.
