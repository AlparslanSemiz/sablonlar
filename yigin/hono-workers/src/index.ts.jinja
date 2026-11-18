import { OpenAPIHono } from "@hono/zod-openapi";
import { createD1LinkStore } from "./features/links/d1-store";
import { createLinksRouter } from "./features/links/routes";
import type { LinkDeps } from "./features/links/use-cases";
import type { AppEnv } from "./platform/app-env";
import { guvenlik } from "./platform/guvenlik";
import { hizSiniri } from "./platform/hiz-siniri";
import { requestContext } from "./platform/middleware";
import { onError, onNotFound, problemResponse } from "./platform/problem";
import { uuidV7 } from "./shared/ids";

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

// Sıra önemli: istek kimliği+env doğrulaması → güvenlik başlıkları/CORS → hız sınırı.
// Güvenlik başlıkları 429/503 yanıtlarında da bulunsun diye hız sınırından önce gelir.
app.use("*", requestContext);
app.use("*", ...guvenlik);
app.use("*", hizSiniri);
app.onError(onError);
app.notFound(onNotFound);

app.get("/health", (c) => c.json({ status: "ok" }));

app.route(
  "/v1/links",
  createLinksRouter((c): LinkDeps => {
    const now = () => new Date();
    const randomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
    return {
      store: createD1LinkStore(c.env.DB),
      newId: () => uuidV7(now, randomBytes),
      randomBytes,
      now,
    };
  }),
);

app.doc31("/openapi.json", {
  openapi: "3.1.0",
  info: { title: "Şablon API", version: "0.1.0" },
});

export default app;
