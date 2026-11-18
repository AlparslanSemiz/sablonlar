import type { Env } from "../env";
import type { Logger } from "./logger";

// Hono'nun bağlama tipi: Workers bağlamaları + istek başına değişkenler.
// RATE_LIMITER isteğe bağlıdır: yerelde ya da yapılandırılmamışsa yoktur (hiz-siniri.ts).
export type AppEnv = {
  Bindings: { DB: D1Database; RATE_LIMITER?: RateLimit } & Record<string, unknown>;
  Variables: { requestId: string; logger: Logger; env: Env };
};
