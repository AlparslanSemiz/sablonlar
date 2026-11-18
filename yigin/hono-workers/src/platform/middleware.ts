import type { MiddlewareHandler } from "hono";
import { type Env, parseEnv } from "../env";
import type { AppEnv } from "./app-env";
import { createLogger } from "./logger";

const GECERLI_ISTEK_KIMLIGI = /^[A-Za-z0-9_-]{8,64}$/;

let onbellek: Env | undefined;
// İzolat başına bir kez doğrulanır; hatalıysa her istek 500 problem+json alır.
function envAl(raw: Record<string, unknown>): Env {
  onbellek ??= parseEnv(raw);
  return onbellek;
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
