import type { MiddlewareHandler } from "hono";
import { type Env, parseEnv } from "../env";
import type { AppEnv } from "./app-env";
import { createLogger } from "./logger";

const GECERLI_ISTEK_KIMLIGI = /^[A-Za-z0-9_-]{8,64}$/;

// Ham env nesnesi başına bir kez doğrulanır (Workers'ta nesne izolat boyunca aynıdır; testte her
// çağrı kendi nesnesini verir, önbellek sızmaz). Hatalıysa her istek 500 problem+json alır.
const onbellek = new WeakMap<object, Env>();
function envAl(raw: Record<string, unknown>): Env {
  let env = onbellek.get(raw);
  if (!env) {
    env = parseEnv(raw);
    onbellek.set(raw, env);
  }
  return env;
}

export const requestContext: MiddlewareHandler<AppEnv> = async (c, next) => {
  const gelen = c.req.header("x-request-id");
  const requestId = gelen && GECERLI_ISTEK_KIMLIGI.test(gelen) ? gelen : crypto.randomUUID();
  c.header("x-request-id", requestId);
  c.set("requestId", requestId);

  const env = envAl(c.env);
  const logger = createLogger(requestId, env.LOG_LEVEL);
  c.set("env", env);
  c.set("logger", logger);

  const basla = Date.now();
  await next();
  logger.info("istek", {
    method: c.req.method,
    path: new URL(c.req.url).pathname,
    status: c.res.status,
    durationMs: Date.now() - basla,
  });
};
