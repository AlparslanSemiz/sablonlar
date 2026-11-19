import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { AppError } from "../shared/errors";
import type { AppEnv } from "./app-env";
import { onError, onNotFound } from "./hata";
import { requestContext } from "./middleware";

function uygulama() {
  const app = new Hono<AppEnv>();
  app.use("*", requestContext);
  app.get("/beklenen", () => {
    throw new AppError(403, "Yetkin yok");
  });
  app.get("/beklenmeyen", () => {
    throw new Error("iç ayrıntı: sql");
  });
  app.onError(onError);
  app.notFound(onNotFound);
  return app;
}

describe("hata sayfaları", () => {
  it("AppError kendi durumu ve başlığıyla döner", async () => {
    const res = await uygulama().request("/beklenen", {}, { ENVIRONMENT: "test" });
    expect(res.status).toBe(403);
    expect(await res.text()).toContain("Yetkin yok");
  });

  it("beklenmeyen hata 500 döner, iç ayrıntı sızmaz", async () => {
    const res = await uygulama().request(
      "/beklenmeyen",
      {},
      { ENVIRONMENT: "test", LOG_LEVEL: "error" },
    );
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain("sql");
  });

  it("bilinmeyen yol 404", async () => {
    const res = await uygulama().request("/yok", {}, { ENVIRONMENT: "test" });
    expect(res.status).toBe(404);
  });
});
