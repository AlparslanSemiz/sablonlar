import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { gecerliKoken } from "../env";
import type { AppEnv } from "./app-env";
import { guvenlik, izinliKoken } from "./guvenlik";
import { requestContext } from "./middleware";
import { onError } from "./problem";

const KOKEN = "https://app.example.com";

function uygulama() {
  const app = new Hono<AppEnv>();
  app.use("*", requestContext);
  app.use("*", ...guvenlik);
  app.get("/x", (c) => c.json({ ok: true }));
  app.onError(onError);
  return app;
}

const istek = (init: RequestInit, env: Record<string, unknown>) =>
  uygulama().request("/x", init, { ENVIRONMENT: "test", ...env });
const koken = (deger: string) => ({ headers: { origin: deger } });

describe("izinliKoken", () => {
  it("yalnız yapılandırılan kökenle birebir eşleşeni döndürür", () => {
    expect(izinliKoken(KOKEN, KOKEN)).toBe(KOKEN);
    expect(izinliKoken("https://evil.example", KOKEN)).toBeNull();
    expect(izinliKoken("https://app.example.com.evil.example", KOKEN)).toBeNull();
    expect(izinliKoken("http://app.example.com", KOKEN)).toBeNull();
  });

  it("yapılandırma boşsa hiçbir köken izin almaz ('*' yok)", () => {
    expect(izinliKoken(KOKEN, "")).toBeNull();
    expect(izinliKoken("*", "")).toBeNull();
    expect(izinliKoken("", "")).toBeNull();
  });

  it("köken başlığı yoksa null döner", () => {
    expect(izinliKoken("", KOKEN)).toBeNull();
  });
});

describe("gecerliKoken (env doğrulaması)", () => {
  it("boş değeri ve düz kökenleri kabul eder", () => {
    for (const d of ["", KOKEN, "http://localhost:5173"]) expect(gecerliKoken(d)).toBe(true);
  });

  it("yol, sorgu, eğik çizgi, joker, şema dışı ve çöp değerleri reddeder", () => {
    const kotu = [`${KOKEN}/`, `${KOKEN}/x`, `${KOKEN}?a=1`, "*", "ftp://a.example", "not a url"];
    for (const d of kotu) expect(gecerliKoken(d)).toBe(false);
  });
});

describe("güvenlik başlıkları", () => {
  it("her yanıtta temel başlıklar var", async () => {
    const res = await istek({}, {});
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBeTruthy();
    expect(res.headers.get("strict-transport-security")).toBeTruthy();
    expect(res.headers.get("referrer-policy")).toBeTruthy();
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it("hata yanıtlarında da bulunur", async () => {
    const res = await uygulama().request("/yok", {}, { ENVIRONMENT: "test" });
    expect(res.status).toBe(404);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("CORS", () => {
  it("yapılandırılan kökene izin verir ve Vary: Origin ekler", async () => {
    const res = await istek(koken(KOKEN), { ALLOWED_ORIGIN: KOKEN });
    expect(res.headers.get("access-control-allow-origin")).toBe(KOKEN);
    expect(res.headers.get("vary")).toContain("Origin");
    expect(res.headers.get("access-control-allow-credentials")).toBeNull();
  });

  it("yabancı köken izin almaz", async () => {
    const res = await istek(koken("https://evil.example"), { ALLOWED_ORIGIN: KOKEN });
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("yapılandırma boşsa hiçbir köken izin almaz", async () => {
    for (const env of [{ ALLOWED_ORIGIN: "" }, {}]) {
      const res = await istek(koken(KOKEN), env);
      expect(res.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("Origin başlığı yoksa CORS başlığı eklenmez", async () => {
    const res = await istek({}, { ALLOWED_ORIGIN: KOKEN });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("ön kontrol (OPTIONS) izinli kökene 204 ve yöntem listesiyle döner, güvenlik başlıklı", async () => {
    const res = await istek(
      { method: "OPTIONS", headers: { origin: KOKEN, "access-control-request-method": "POST" } },
      { ALLOWED_ORIGIN: KOKEN },
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(KOKEN);
    expect(res.headers.get("access-control-allow-methods")).toContain("POST");
    expect(res.headers.get("access-control-allow-headers")).toContain("idempotency-key");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("ön kontrol yabancı kökene izin başlığı vermez", async () => {
    const res = await istek(
      { method: "OPTIONS", headers: { origin: "https://evil.example" } },
      { ALLOWED_ORIGIN: KOKEN },
    );
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("geçersiz ALLOWED_ORIGIN yapılandırması 500 problem+json verir", async () => {
    const res = await istek({}, { ALLOWED_ORIGIN: `${KOKEN}/yol` });
    expect(res.status).toBe(500);
  });
});
