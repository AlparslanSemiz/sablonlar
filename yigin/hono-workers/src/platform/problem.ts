import type { Context, ErrorHandler, NotFoundHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { AppError, type ProblemDetails } from "../shared/errors";
import type { AppEnv } from "./app-env";

const TUR_TABANI = "https://sablon.invalid/problems/";

export function problemResponse(c: Context<AppEnv>, p: ProblemDetails): Response {
  const govde = { ...p, instance: c.var.requestId ? `urn:request:${c.var.requestId}` : undefined };
  return c.newResponse(JSON.stringify(govde), p.status as ContentfulStatusCode, {
    "content-type": "application/problem+json",
  });
}

export const onError: ErrorHandler<AppEnv> = (e, c) => {
  if (e instanceof AppError) {
    return problemResponse(c, {
      type: `${TUR_TABANI}${e.slug}`,
      title: e.title,
      status: e.status,
      detail: e.message,
    });
  }
  // Beklenmeyen hata: ayrıntı istemciye gitmez, yalnız istek kimliğiyle loglanır.
  c.var.logger?.error("beklenmeyen hata", { error: e.name });
  return problemResponse(c, {
    type: `${TUR_TABANI}internal`,
    title: "Beklenmeyen hata",
    status: 500,
  });
};

export const onNotFound: NotFoundHandler<AppEnv> = (c) =>
  problemResponse(c, { type: `${TUR_TABANI}not-found`, title: "Bulunamadı", status: 404 });
