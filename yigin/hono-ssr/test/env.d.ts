import type { D1Migration } from "@cloudflare/vitest-plugin";

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database;
      RATE_LIMITER?: RateLimit;
      GIRIS_SINIRI?: RateLimit;
      TEST_MIGRATIONS: D1Migration[];
    }
  }
}
