import { describe, expect, it } from "vitest";
import { istemci as yeniIstemci } from "../test/istemci";
import app from "./index";

const istemci = (ip?: string) => yeniIstemci(app, ip);

// Bağlama testi (kenar): ara katmanların sırası, güvenlik başlıkları, CSRF ve hata sayfaları.
describe("index.tsx bağlaması", () => {
  it("/saglik istek kimliği ve güvenlik başlıklarıyla döner", async () => {
    const res = await istemci().iste("/saglik");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-request-id")).toBeTruthy();
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const csp = res.headers.get("content-security-policy") ?? "";
    for (const parca of ["default-src 'none'", "form-action 'self'", "frame-ancestors 'none'"]) {
      expect(csp).toContain(parca);
    }
  });

  it("ana sayfa sunucuda üretilen HTML'dir; anonim kullanıcıya giriş bağlantısı verir", async () => {
    const res = await istemci().iste("/");
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();
    expect(html).toMatch(/^<!DOCTYPE html>|^<html/);
    expect(html).toContain('href="/giris"');
  });

  it("başka kökenden form gönderimi CSRF denetiminde 403 alır", async () => {
    const res = await istemci().gonder(
      "/kayit",
      { eposta: "ali@ornek.example", parola: "dogru-parola-123" },
      "https://kotu.example",
    );
    expect(res.status).toBe(403);
  });

  it("bilinmeyen yol 404 HTML hata sayfası verir, güvenlik başlıklarıyla", async () => {
    const res = await istemci().iste("/yok-boyle");
    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toContain("text/html");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await res.text()).toContain("Sayfa bulunamadı");
  });
});
