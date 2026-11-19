import type { Env } from "../env";
import type { Kimlik } from "../shared/authorize";
import type { Logger } from "./logger";

export type OturumBilgisi = { kimlik: Kimlik; eposta: string };

// Hono'nun bağlama tipi: Workers bağlamaları + istek başına değişkenler.
// Hız sınırı bağlamaları isteğe bağlıdır: yerelde ya da yapılandırılmamışsa yoktur (hiz-siniri.ts).
// `oturum` oturum ara katmanında doldurulur (src/features/hesap/routes.tsx); yoksa istek anonimdir.
export type AppEnv = {
  Bindings: { DB: D1Database; RATE_LIMITER?: RateLimit; GIRIS_SINIRI?: RateLimit } & Record<
    string,
    unknown
  >;
  Variables: { requestId: string; logger: Logger; env: Env; oturum?: OturumBilgisi };
};
