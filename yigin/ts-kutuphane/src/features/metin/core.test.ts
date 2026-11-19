import { describe, expect, it } from "vitest";
import { EN_UZUN_SLUG, slugla } from "./core.js";

describe("slugla", () => {
  it("Türkçe harfleri ASCII'ye çevirir ve küçültür", () => {
    expect(slugla("Işık Çağı Şöyle Üzgün")).toEqual({ ok: true, value: "isik-cagi-soyle-uzgun" });
  });

  it("aksanları atar, ardışık ayraçları tek tireye indirir, uçlardaki tireleri siler", () => {
    expect(slugla("  Crème  brûlée -- İstanbul!  ")).toEqual({
      ok: true,
      value: "creme-brulee-istanbul",
    });
  });

  it("rakamları korur", () => {
    expect(slugla("Sürüm 2.0")).toEqual({ ok: true, value: "surum-2-0" });
  });

  it("yalnız ayraçtan oluşan girdi bos-girdi hatasıdır", () => {
    expect(slugla("  ?!  ")).toEqual({ ok: false, error: "bos-girdi" });
    expect(slugla("")).toEqual({ ok: false, error: "bos-girdi" });
  });

  it("sınırdan uzun sonuç cok-uzun hatasıdır; sınır dahil kabul edilir", () => {
    expect(slugla("a".repeat(EN_UZUN_SLUG))).toEqual({ ok: true, value: "a".repeat(EN_UZUN_SLUG) });
    expect(slugla("a".repeat(EN_UZUN_SLUG + 1))).toEqual({ ok: false, error: "cok-uzun" });
    expect(slugla("abc", 2)).toEqual({ ok: false, error: "cok-uzun" });
  });
});
