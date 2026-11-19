import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guncellemeZorunlu, surumAyristir, surumBilgisiOku, surumKarsilastir } from "./surum.ts";

const dosya = (yol: string) => readFileSync(new URL(yol, import.meta.url), "utf8");

describe("surumAyristir", () => {
  it("MAJOR.MINOR.PATCH ayrıştırır, başka biçimi reddeder", () => {
    expect(surumAyristir("1.22.3")).toEqual([1, 22, 3]);
    for (const kotu of ["1.2", "v1.2.3", "1.2.3-beta", "1.2.x", "", " 1.2.3"]) {
      expect(surumAyristir(kotu), kotu).toBeNull();
    }
  });
});

describe("surumKarsilastir", () => {
  it("sayısal karşılaştırır (10 > 9), eşitte 0, geçersizde null döner", () => {
    expect(surumKarsilastir("1.10.0", "1.9.0")).toBeGreaterThan(0);
    expect(surumKarsilastir("1.2.3", "1.2.4")).toBeLessThan(0);
    expect(surumKarsilastir("2.0.0", "1.99.99")).toBeGreaterThan(0);
    expect(surumKarsilastir("1.2.3", "1.2.3")).toBe(0);
    expect(surumKarsilastir("1.2.3", "bozuk")).toBeNull();
    expect(surumKarsilastir("bozuk", "1.2.3")).toBeNull();
  });
});

describe("guncellemeZorunlu", () => {
  it("yalnız mevcut sürüm min_version'dan eskiyse true", () => {
    expect(guncellemeZorunlu("0.1.0", "0.2.0")).toBe(true);
    expect(guncellemeZorunlu("0.2.0", "0.2.0")).toBe(false);
    expect(guncellemeZorunlu("0.3.0", "0.2.0")).toBe(false);
  });

  it("geçersiz sürümde zorlamaz (kullanıcıyı kilitlemez)", () => {
    expect(guncellemeZorunlu("bozuk", "0.2.0")).toBe(false);
    expect(guncellemeZorunlu("0.1.0", "bozuk")).toBe(false);
  });
});

describe("surumBilgisiOku", () => {
  it("geçerli bilgiyi okur", () => {
    const sonuc = surumBilgisiOku('{"version":"1.2.0","min_version":"1.0.0"}');
    expect(sonuc).toEqual({ ok: true, value: { version: "1.2.0", min_version: "1.0.0" } });
  });

  it("bozuk JSON, yanlış şema ve min_version > version hatalarını ayırır", () => {
    expect(surumBilgisiOku("{bozuk")).toEqual({ ok: false, error: "bozuk-json" });
    expect(surumBilgisiOku('{"version":"1.0.0"}')).toEqual({ ok: false, error: "yanlis-sema" });
    expect(surumBilgisiOku('{"version":1,"min_version":"1.0.0"}')).toEqual({
      ok: false,
      error: "yanlis-sema",
    });
    expect(surumBilgisiOku('{"version":"1.0.0","min_version":"1.1.0"}')).toEqual({
      ok: false,
      error: "min-asiyor",
    });
  });
});

describe("public/surum.json (yayın bilgisi)", () => {
  it("geçerlidir: min_version, version'dan büyük değildir", () => {
    const sonuc = surumBilgisiOku(dosya("../../public/surum.json"));
    expect(
      sonuc,
      "public/surum.json: min_version version'ı aşıyor ya da biçim bozuk",
    ).toMatchObject({
      ok: true,
    });
  });

  it("version, package.json sürümüyle aynıdır", () => {
    const paket = JSON.parse(dosya("../../package.json")) as { version: string };
    const bilgi = JSON.parse(dosya("../../public/surum.json")) as { version: string };
    expect(bilgi.version).toBe(paket.version);
  });
});
