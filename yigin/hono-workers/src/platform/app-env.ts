import type { Env } from "../env";
import type { Logger } from "./logger";

// Hono'nun bağlama tipi: Workers bağlamaları + istek başına değişkenler.
export type AppEnv = {
  Bindings: { DB: D1Database } & Record<string, unknown>;
  Variables: { requestId: string; logger: Logger; env: Env };
};
