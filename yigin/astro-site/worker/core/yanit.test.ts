import { describe, expect, it } from "vitest";
import { jsonYanit, yonlendir } from "./yanit";

describe("jsonYanit", () => {
  it("durum, içerik türü ve gövdeyi yazar; önbelleğe almaz", async () => {
    const yanit = jsonYanit(201, { tamam: true });
    expect(yanit.status).toBe(201);
    expect(yanit.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(yanit.headers.get("cache-control")).toBe("no-store");
    expect(await yanit.json()).toEqual({ tamam: true });
  });

  it("ek başlıklar eklenir ve öntanımlıyı ezebilir", () => {
    const yanit = jsonYanit(
      429,
      { hata: "cok-fazla" },
      { "retry-after": "60", "cache-control": "private" },
    );
    expect(yanit.headers.get("retry-after")).toBe("60");
    expect(yanit.headers.get("cache-control")).toBe("private");
  });
});

describe("yonlendir", () => {
  it("öntanımlı 303 ve location başlığı verir", () => {
    const yanit = yonlendir("/tesekkurler/");
    expect(yanit.status).toBe(303);
    expect(yanit.headers.get("location")).toBe("/tesekkurler/");
    expect(yanit.headers.get("cache-control")).toBe("no-store");
    expect(yanit.body).toBeNull();
  });

  it("verilen durum kodunu kullanır", () => {
    expect(yonlendir("/yeni/", 301).status).toBe(301);
  });

  it("mutlak adres ve protokol-göreli adresi reddeder (açık yönlendirme yok)", () => {
    expect(() => yonlendir("https://baska.example/")).toThrow(/göreli/);
    expect(() => yonlendir("//baska.example/")).toThrow(/göreli/);
  });
});
