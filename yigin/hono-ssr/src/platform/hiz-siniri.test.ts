import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { AppEnv } from "./app-env";
import { onError } from "./hata";
import { hizSiniri, istemciAnahtari } from "./hiz-siniri";
import { requestContext } from "./middleware";

function uygulama() {
  const app = new Hono<AppEnv>();
  app.use("*", requestContext);
  app.use("*", hizSiniri("GIRIS_SINIRI"));
  app.get("/x", (c) => c.text("ok"));
  app.onError(onError);
  return app;
}

function sahte(success: boolean) {
  const anahtarlar: string[] = [];
  const baglama: RateLimit = {
    limit: async ({ key }) => {
      anahtarlar.push(key);
      return { success };
    },
  };
  return { baglama, anahtarlar };
}

const istek = (env: Record<string, unknown>, headers: Record<string, string> = {}) =>
  uygulama().request("/x", { headers }, env);

describe("hizSiniri", () => {
  it("izin verilen istek geçer; anahtar istemci adresidir", async () => {
    const s = sahte(true);
    const res = await istek(
      { ENVIRONMENT: "production", GIRIS_SINIRI: s.baglama },
      { "cf-connecting-ip": "203.0.113.5" },
    );
    expect(res.status).toBe(200);
    expect(s.anahtarlar).toEqual(["203.0.113.5"]);
  });

  it("sınır aşılınca 429, Retry-After ve HTML hata sayfası", async () => {
    const res = await istek({ ENVIRONMENT: "production", GIRIS_SINIRI: sahte(false).baglama });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(await res.text()).toContain("Çok fazla istek");
  });

  it("bağlama yoksa yerelde geçer, canlıda 503 (kapalı-başarısız)", async () => {
    expect((await istek({ ENVIRONMENT: "test" })).status).toBe(200);
    expect((await istek({ ENVIRONMENT: "production" })).status).toBe(503);
  });

  it("adres başlığı yoksa ortak anahtar kullanılır", () => {
    expect(istemciAnahtari(undefined)).toBe("bilinmiyor");
    expect(istemciAnahtari("")).toBe("bilinmiyor");
  });
});
