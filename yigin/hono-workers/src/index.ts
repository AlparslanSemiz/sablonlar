import { OpenAPIHono } from "@hono/zod-openapi";
import { createD1LinkStore } from "./features/links/d1-store";
import { createLinksRouter } from "./features/links/routes";
import type { LinkDeps } from "./features/links/use-cases";
import type { AppEnv } from "./platform/app-env";
import { requestContext } from "./platform/middleware";
import { onError, onNotFound, problemResponse } from "./platform/problem";

// Tek bağlama noktası (kural 8): bağımlılıklar yalnız burada birbirine bağlanır.
const app = new OpenAPIHono<AppEnv>({
  defaultHook: (sonuc, c) => {
    if (sonuc.success) return;
    return problemResponse(c, {
      type: "https://sablon.invalid/problems/validation",
      title: "Geçersiz istek",
      status: 422,
      errors: sonuc.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  },
});

app.use("*", requestContext);
app.onError(onError);
app.notFound(onNotFound);

app.get("/health", (c) => c.json({ status: "ok" }));

app.route(
  "/v1/links",
  createLinksRouter(
    (c): LinkDeps => ({
      store: createD1LinkStore(c.env.DB),
      newId: () => crypto.randomUUID(),
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      now: () => new Date(),
    }),
  ),
);

app.doc31("/openapi.json", {
  openapi: "3.1.0",
  info: { title: "Şablon API", version: "0.1.0" },
});

export default app;
