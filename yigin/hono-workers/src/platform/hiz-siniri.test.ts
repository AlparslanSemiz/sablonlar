import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "./app-env";
import { hizSiniri } from "./hiz-siniri";
import { requestContext } from "./middleware";
import { onError } from "./problem";

function uygulama() {
  const app = new Hono<AppEnv>();
  app.use("*", requestContext);
  app.use("*", hizSiniri);
  app.get("/x", (c) => c.json({ ok: true }));
  app.onError(onError);
  return app;
}

// Sahte bağlama: gelen anahtarları kaydeder, kararı dışarıdan alır.
function sahteSinirlayici(success: boolean) {
  const anahtarlar: string[] = [];
  const baglama: RateLimit = {
    limit: async ({ key }) => {
      anahtarlar.push(key);
      return { success };
    },
  };
  return { baglama, anahtarlar };
}

const istek = (env: Record<string, unknown>, headers?: Record<string, string>) =>
  uygulama().request("/x", { headers: headers ?? {} }, { ENVIRONMENT: "test", ...env });

const loglar = () => vi.spyOn(console, "log").mockImplementation(() => undefined);
const logMesajlari = (spy: ReturnType<typeof loglar>) =>
  spy.mock.calls.map((c) => JSON.parse(String(c[0])) as { level: string; msg: string });

afterEach(() => vi.restoreAllMocks());

describe("hiz-siniri: bağlama var", () => {
  it("sınır içindeyse isteği geçirir ve istemci adresini anahtar yapar", async () => {
    const { baglama, anahtarlar } = sahteSinirlayici(true);
    const res = await istek({ RATE_LIMITER: baglama }, { "cf-connecting-ip": "203.0.113.7" });
    expect(res.status).toBe(200);
    expect(anahtarlar).toEqual(["203.0.113.7"]);
  });

  it("adres başlığı yoksa ortak 'bilinmiyor' anahtarı kullanılır", async () => {
    const { baglama, anahtarlar } = sahteSinirlayici(true);
    await istek({ RATE_LIMITER: baglama });
    await istek({ RATE_LIMITER: baglama }, { "cf-connecting-ip": "" });
    expect(anahtarlar).toEqual(["bilinmiyor", "bilinmiyor"]);
  });

  it("sınır aşılınca 429 RFC 9457 problem+json ve Retry-After döner", async () => {
    const { baglama } = sahteSinirlayici(false);
    const res = await istek({ RATE_LIMITER: baglama });
    expect(res.status).toBe(429);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(res.headers.get("retry-after")).toBe("60");
    expect(await res.json()).toMatchObject({
      type: expect.stringContaining("rate-limited"),
      title: "Çok fazla istek",
      status: 429,
    });
  });

  it("üretimde de bağlama çalışır", async () => {
    const { baglama } = sahteSinirlayici(false);
    const res = await istek({ ENVIRONMENT: "production", RATE_LIMITER: baglama });
    expect(res.status).toBe(429);
  });
});

describe("hiz-siniri: bağlama yok (tanımlı davranış)", () => {
  it.each(["development", "test"])("%s: isteği geçirir ve uyarı loglar", async (ortam) => {
    const spy = loglar();
    const res = await istek({ ENVIRONMENT: ortam });
    expect(res.status).toBe(200);
    expect(logMesajlari(spy)).toContainEqual(
      expect.objectContaining({ level: "warn", msg: expect.stringContaining("bağlaması yok") }),
    );
  });

  it.each(["staging", "production"])(
    "%s: 503 problem ile reddeder ve hata loglar",
    async (ortam) => {
      const spy = loglar();
      const res = await istek({ ENVIRONMENT: ortam });
      expect(res.status).toBe(503);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
      expect(await res.json()).toMatchObject({ status: 503 });
      expect(logMesajlari(spy)).toContainEqual(expect.objectContaining({ level: "error" }));
    },
  );
});
