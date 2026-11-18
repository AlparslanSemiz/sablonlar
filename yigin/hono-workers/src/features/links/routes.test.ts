import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import app from "../../index";

// Kenar testi: gerçek Hono uygulaması + gerçek (yerel) D1. Veritabanı mock'lanmaz.
const call = (path: string, init?: RequestInit) => app.request(path, init, env);
const post = (body: unknown) =>
  call("/v1/links", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM links").run();
});

describe("POST /v1/links", () => {
  it("201 ile kaydı oluşturur ve D1'e yazar", async () => {
    const res = await post({ url: "https://example.com/x", code: "deneme" });
    expect(res.status).toBe(201);
    expect(res.headers.get("x-request-id")).toBeTruthy();
    const body = (await res.json()) as { code: string; url: string };
    expect(body).toMatchObject({ code: "deneme", url: "https://example.com/x" });
    const satir = await env.DB.prepare("SELECT url FROM links WHERE code = ?1")
      .bind("deneme")
      .first();
    expect(satir).toEqual({ url: "https://example.com/x" });
  });

  it("kod verilmezse kod üretir", async () => {
    const res = await post({ url: "https://example.com" });
    const body = (await res.json()) as { code: string };
    expect(res.status).toBe(201);
    expect(body.code).toHaveLength(7);
  });

  it("aynı kod ikinci kez gelirse 409 problem+json döner", async () => {
    await post({ url: "https://example.com", code: "ayni" });
    const res = await post({ url: "https://example.org", code: "ayni" });
    expect(res.status).toBe(409);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(await res.json()).toMatchObject({ status: 409, title: "Kod kullanımda" });
  });

  it("geçersiz adreste 422 problem+json döner", async () => {
    const res = await post({ url: "javascript:alert(1)" });
    expect(res.status).toBe(422);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("gövde şemaya uymazsa kenarda 422 ve alan hataları döner", async () => {
    const res = await post({ code: "x" });
    expect(res.status).toBe(422);
    const body = (await res.json()) as { errors: { path: string }[] };
    expect(body.errors.map((e) => e.path)).toContain("url");
  });
});

describe("GET /v1/links", () => {
  it("en yeniyi başa koyarak listeler ve limiti uygular", async () => {
    await post({ url: "https://a.io", code: "aaa" });
    await post({ url: "https://b.io", code: "bbb" });
    const res = await call("/v1/links?limit=1");
    const body = (await res.json()) as { items: unknown[] };
    expect(res.status).toBe(200);
    expect(body.items).toHaveLength(1);
  });

  it("limit sınır dışındaysa 422 döner", async () => {
    expect((await call("/v1/links?limit=0")).status).toBe(422);
  });
});

describe("genel", () => {
  it("/openapi.json sözleşmeyi sunar", async () => {
    const doc = (await (await call("/openapi.json")).json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toContain("/v1/links");
  });

  it("bilinmeyen yol 404 problem+json döner", async () => {
    const res = await call("/yok");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
  });

  it("gelen geçerli x-request-id aynen döner", async () => {
    const res = await call("/health", { headers: { "x-request-id": "istek-12345678" } });
    expect(res.headers.get("x-request-id")).toBe("istek-12345678");
  });
});
