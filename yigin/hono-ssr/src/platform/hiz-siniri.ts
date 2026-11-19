import type { MiddlewareHandler } from "hono";
import { AppError } from "../shared/errors";
import type { AppEnv } from "./app-env";

const YEREL_ORTAMLAR: readonly string[] = ["development", "test"];
// wrangler.jsonc'taki simple.period ile aynı olmalı (saniye).
const YENIDEN_DENE_SN = "60";
type Baglama = "RATE_LIMITER" | "GIRIS_SINIRI";

// Anahtar: istemci adresi. Yalnız sayaç anahtarı olarak kullanılır, loglanmaz (kişisel veri yok).
export function istemciAnahtari(basligi: string | undefined): string {
  return basligi && basligi.length > 0 ? basligi : "bilinmiyor";
}

// Workers Rate Limiting bağlaması (wrangler.jsonc `ratelimits`). Bağlama yoksa davranış tanımlıdır:
//  - development/test: istek geçer ve uyarı loglanır (yerelde bağlama olmayabilir);
//  - staging/production: 503 (kapalı-başarısız; sessiz açık kalmaz).
// Sınır aşılınca 429 + Retry-After; AppError tek yakalayıcıda HTML hata sayfasına döner.
export function hizSiniri(baglama: Baglama): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const sinirlayici = c.env[baglama];
    if (!sinirlayici) {
      if (!YEREL_ORTAMLAR.includes(c.var.env.ENVIRONMENT)) {
        c.var.logger.error("hız sınırı bağlaması yok; istek reddedildi", { baglama });
        throw new AppError(503, "Hizmet geçici olarak kullanılamıyor");
      }
      c.var.logger.warn("hız sınırı bağlaması yok; yerelde geçiriliyor", { baglama });
      return next();
    }
    const { success } = await sinirlayici.limit({
      key: istemciAnahtari(c.req.header("cf-connecting-ip")),
    });
    if (!success) {
      c.header("retry-after", YENIDEN_DENE_SN);
      throw new AppError(429, "Çok fazla istek", "Biraz sonra yeniden dene.");
    }
    return next();
  };
}
