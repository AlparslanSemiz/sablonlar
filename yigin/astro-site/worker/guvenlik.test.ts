// Kenar testleri (workerd, ağ yok): güvenlik başlıkları ve CSP, statik varlıklar dahil.
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import type { Env } from "./env";
import { CSP, guvenlikBasliklari } from "./guvenlik";
import worker from "./index";

const GEREKLI = [
  "content-security-policy",
  "strict-transport-security",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];

function sahteVarlik(yanit: Response): Env {
  return { ASSETS: { fetch: async () => yanit } } as unknown as Env;
}

describe("guvenlikBasliklari", () => {
  it("frame-ancestors none, HSTS, nosniff, Referrer-Policy ve Permissions-Policy yazar", () => {
    const y = guvenlikBasliklari(new Response("x"));
    for (const ad of GEREKLI) expect(y.headers.get(ad), ad).toBeTruthy();
    expect(y.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(y.headers.get("strict-transport-security")).toMatch(/max-age=\d+/);
    expect(y.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("CSP: Turnstile ve çerezsiz analitik alanları izinli, satır içi script/stil ve eval yok", () => {
    expect(CSP).toContain(
      "script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
    );
    expect(CSP).toContain("frame-src https://challenges.cloudflare.com");
    expect(CSP).toContain(
      "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com",
    );
    expect(CSP).not.toMatch(/unsafe-inline|unsafe-eval/);
    expect(CSP).toContain("default-src 'none'");
    expect(CSP).toContain("object-src 'none'");
    expect(CSP).toContain("form-action 'self'");
  });

  it("Set-Cookie başlığı atılır; gövde, durum ve diğer başlıklar korunur", async () => {
    const kaynak = new Response("govde", {
      status: 201,
      headers: { "set-cookie": "a=1", "x-ozel": "evet" },
    });
    const y = guvenlikBasliklari(kaynak);
    expect(y.headers.has("set-cookie")).toBe(false);
    expect(y.status).toBe(201);
    expect(y.headers.get("x-ozel")).toBe("evet");
    expect(await y.text()).toBe("govde");
  });

  it("yönlendirme yanıtlarında da başlıklar yazılır", () => {
    const y = guvenlikBasliklari(new Response(null, { status: 303, headers: { location: "/x/" } }));
    expect(y.status).toBe(303);
    expect(y.headers.get("location")).toBe("/x/");
    expect(y.headers.get("content-security-policy")).toBeTruthy();
  });
});

describe("Worker yanıtları", () => {
  it("statik varlık (HTML) yanıtı da başlıklarla çıkar ve çerez yazmaz", async () => {
    const varlik = new Response("<html></html>", {
      headers: { "content-type": "text/html", "set-cookie": "oturum=1" },
    });
    const y = await worker.fetch(new Request("https://ornek.example.com/tr/"), sahteVarlik(varlik));
    for (const ad of GEREKLI) expect(y.headers.get(ad), ad).toBeTruthy();
    expect(y.headers.has("set-cookie")).toBe(false);
  });

  it("404 varlık yanıtı da başlıklıdır", async () => {
    const y = await worker.fetch(
      new Request("https://ornek.example.com/yok/"),
      sahteVarlik(new Response("yok", { status: 404 })),
    );
    expect(y.status).toBe(404);
    expect(y.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it("gerçek ASSETS bağlamasından gelen varlık (robots.txt) başlıklıdır; çerez yok", async () => {
    const y = await worker.fetch(new Request("https://ornek.example.com/robots.txt"), env);
    expect(y.status).toBe(200);
    for (const ad of GEREKLI) expect(y.headers.get(ad), ad).toBeTruthy();
    expect(y.headers.has("set-cookie")).toBe(false);
  });

  it("/saglik JSON döner ve başlıklıdır (gerçek çalışma zamanı)", async () => {
    const y = await worker.fetch(new Request("https://ornek.example.com/saglik"), env);
    expect(y.status).toBe(200);
    expect(await y.json()).toEqual({ durum: "tamam" });
    expect(y.headers.get("x-content-type-options")).toBe("nosniff");
    expect(y.headers.has("set-cookie")).toBe(false);
  });
});
