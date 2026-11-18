import { describe, expect, it } from "vitest";
import app from "./index";

// Bağlama testi (birim): ara katmanların index.ts'te doğru sırayla bağlandığını ve newId'nin
// UUIDv7 verdiğini gösterir. Gerçek D1 gerektirmez: DB sahtedir (kenar testleri routes.test.ts'te).
const KOKEN = "https://app.example.com";
const UUIDV7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function sahteDb() {
  const eklenenler: unknown[][] = [];
  const db = {
    prepare: () => ({
      bind: (...args: unknown[]) => ({
        run: async () => {
          eklenenler.push(args);
          return { meta: { changes: 1 } };
        },
      }),
    }),
  } as unknown as D1Database;
  return { db, eklenenler };
}

const env = (ek: Record<string, unknown> = {}) => ({
  ENVIRONMENT: "test",
  DB: sahteDb().db,
  ...ek,
});

describe("index.ts bağlaması", () => {
  it("/health güvenlik başlıkları ve istek kimliğiyle döner", async () => {
    const res = await app.request("/health", {}, env());
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  it("CORS yapılandırmadan gelir: izinli köken geçer, yabancı geçmez", async () => {
    const ok = await app.request(
      "/health",
      { headers: { origin: KOKEN } },
      env({ ALLOWED_ORIGIN: KOKEN }),
    );
    expect(ok.headers.get("access-control-allow-origin")).toBe(KOKEN);
    const yabanci = await app.request(
      "/health",
      { headers: { origin: "https://evil.example" } },
      env({ ALLOWED_ORIGIN: KOKEN }),
    );
    expect(yabanci.headers.get("access-control-allow-origin")).toBeNull();
    const bos = await app.request("/health", { headers: { origin: KOKEN } }, env());
    expect(bos.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("hız sınırı bağlı: aşılınca 429 problem, güvenlik başlıklarıyla", async () => {
    const RATE_LIMITER: RateLimit = { limit: async () => ({ success: false }) };
    const res = await app.request("/health", {}, env({ RATE_LIMITER }));
    expect(res.status).toBe(429);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("canlı ortamda hız sınırı bağlaması yoksa 503 verir", async () => {
    const res = await app.request("/health", {}, env({ ENVIRONMENT: "production" }));
    expect(res.status).toBe(503);
  });

  it("yeni kayıt kimliği UUIDv7'dir", async () => {
    const { db, eklenenler } = sahteDb();
    const res = await app.request(
      "/v1/links",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: "https://example.com", code: "deneme" }),
      },
      env({ DB: db }),
    );
    expect(res.status).toBe(201);
    const { id } = (await res.json()) as { id: string };
    expect(id).toMatch(UUIDV7);
    expect(eklenenler[0]?.[0]).toBe(id);
  });

  it("OpenAPI sözleşmesi hâlâ sunuluyor", async () => {
    const res = await app.request("/openapi.json", {}, env());
    expect(res.status).toBe(200);
  });
});
