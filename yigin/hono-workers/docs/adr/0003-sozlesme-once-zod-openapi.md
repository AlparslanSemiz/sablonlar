# 0003: Sözleşme önce, @hono/zod-openapi

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

API sözleşmesi habersiz değişirse istemciler kırılır. İstek/yanıt tipi bir yerde, doğrulama başka yerde, belge üçüncü yerde yazılırsa kayar (kod-kalitesi §4: tek doğruluk kaynağı).

## Karar

Her uç `createRoute` ile zod şemasından tanımlanır; doğrulama, tip ve `/openapi.json` aynı şemadan gelir.

## Değerlendirilen seçenekler

- **Varsayılan (radar): Hono + zod-openapi.** Seçilen.
- **Düz Hono + `@hono/zod-validator`:** Hafif ama OpenAPI belgesi elle ya da ayrı üretilir; kayma riski.
- **tRPC:** Yalnız kendi TS istemcin varsa mantıklı; genel/mobil API ve OpenAPI uyumunu kaybettirir.

## Sonuçlar

- \+ Girdi kenarda ayrıştırılır (kural 5); sözleşme çalışan koddan üretilir; hata gövdesi RFC 9457 ile şemalı.
- − Route dosyaları biraz uzun. Zod 4 ve `@hono/zod-openapi` sürümleri birlikte yükseltilir.

## Çıkış planı (1Y)

Şemalar saf zod; `createRoute` çağrıları sıradan Hono route'larına ve `zod-validator`'a çevrilebilir. Kullanım durumları ve çekirdek etkilenmez.
