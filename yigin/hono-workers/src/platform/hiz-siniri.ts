import type { MiddlewareHandler } from "hono";
import { AppError } from "../shared/errors";
import type { AppEnv } from "./app-env";

const YEREL_ORTAMLAR: readonly string[] = ["development", "test"];
const BILINMEYEN_ISTEMCI = "bilinmiyor";
// wrangler.jsonc'taki simple.period ile aynı olmalı (saniye).
const YENIDEN_DENE_SN = "60";

// Anahtar: istemci adresi. Yalnız sayaç anahtarı olarak kullanılır, loglanmaz (kişisel veri yok).
function istemciAnahtari(basligi: string | undefined): string {
  return basligi && basligi.length > 0 ? basligi : BILINMEYEN_ISTEMCI;
}

// Workers Rate Limiting bağlaması (wrangler.jsonc `ratelimits`, adı RATE_LIMITER).
// Bağlama yoksa davranış tanımlıdır:
//  - development/test: istek geçer ve uyarı loglanır (yerelde bağlama olmayabilir);
//  - staging/production: istek 503 problem ile reddedilir (kapalı-başarısız; sessiz açık kalmaz).
// Sınır aşılınca 429 problem+json (RFC 9457) ve Retry-After döner; AppError onError'a gider.
export const hizSiniri: MiddlewareHandler<AppEnv> = async (c, next) => {
  const sinirlayici = c.env.RATE_LIMITER;
  if (!sinirlayici) {
    if (!YEREL_ORTAMLAR.includes(c.var.env.ENVIRONMENT)) {
      c.var.logger.error("hız sınırı bağlaması yok; istek reddedildi");
      throw new AppError(503, "rate-limit-unavailable", "Hizmet geçici olarak kullanılamıyor");
    }
    c.var.logger.warn("hız sınırı bağlaması yok; yerelde geçiriliyor");
    return next();
  }

  const { success } = await sinirlayici.limit({
    key: istemciAnahtari(c.req.header("cf-connecting-ip")),
  });
  if (!success) {
    c.header("retry-after", YENIDEN_DENE_SN);
    throw new AppError(429, "rate-limited", "Çok fazla istek", "Biraz sonra yeniden dene.");
  }
  return next();
};
