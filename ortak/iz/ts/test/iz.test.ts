import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { adim, dogrula, ekle, maskele, uuid7, type Json } from "../src/index.js";

const TD = join(import.meta.dirname, "..", "..", "testdata");
const oku = (ad: string) => readFileSync(join(TD, ad), "utf8");
const girdiler = JSON.parse(oku("defter_girdi.json")) as Record<string, string>[];
const gecici = () => mkdtempSync(join(tmpdir(), "iz-"));

function uret(yol: string) {
  for (const g of girdiler) ekle(yol, g.tur!, g.ozne!, g.karar!, g.gerekce!, g.kim!, g.anahtar!, g.zaman);
}

describe("defter", () => {
  it("Python altın dosyasıyla bayt bayt aynı üretir", () => {
    const p = join(gecici(), "d.jsonl");
    uret(p);
    expect(readFileSync(p, "utf8")).toBe(oku("defter_altin.jsonl"));
  });
  it("Python'un yazdığı altın defteri doğrular", () => {
    expect(dogrula(join(TD, "defter_altin.jsonl"))).toEqual([]);
  });
  it("bozuk satırı numarasıyla söyler", () => {
    expect(dogrula(join(TD, "defter_bozuk.jsonl"))).toEqual([oku("defter_bozuk.beklenen").trim()]);
  });
  it("aynı anahtarı reddeder", () => {
    const p = join(gecici(), "d.jsonl");
    uret(p);
    expect(() => ekle(p, "t", "o", "k", "g", "kim", "k-001")).toThrow(/anahtar zaten var/);
  });
  it("silinen satır zinciri kırar", () => {
    const p = join(gecici(), "d.jsonl");
    uret(p);
    const s = readFileSync(p, "utf8").split("\n");
    s.splice(1, 1);
    writeFileSync(p, s.join("\n"));
    expect(dogrula(p)[0]).toMatch(/^satır 2/);
  });
});

describe("maske", () => {
  it("altın durumlar", () => {
    const durumlar = JSON.parse(oku("maskele.json")) as { girdi: Json; beklenen: Json }[];
    for (const d of durumlar) expect(maskele(d.girdi)).toEqual(d.beklenen);
  });
});

describe("adim", () => {
  it("iç içe adım, üst kimliği, hata sınıfı, maskeleme", async () => {
    const kok = join(gecici(), ".iz");
    const g = join(gecici(), "g.txt");
    writeFileSync(g, "girdi");
    await adim("uret", { girdiler: [g], nitelikler: { token: "abc" }, kok, kosu: "K1" }, async (a) => {
      await adim("ic", { kok, kosu: "K1" }, () => undefined);
      a.cikti(g);
    });
    await expect(adim("bozuk", { kok, kosu: "K1" }, () => { throw new TypeError("x"); })).rejects.toThrow();
    const kay = readFileSync(join(kok, "kosular", "K1.jsonl"), "utf8").trim().split("\n")
      .map((s) => JSON.parse(s) as Record<string, any>);
    const ana = kay.find((k) => k.ad === "uret")!;
    expect(kay.find((k) => k.ad === "ic")!.ust).toBe(ana.adim);
    expect(ana.nitelikler.token).toBe("***");
    expect(ana.cikti[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(kay.find((k) => k.ad === "bozuk")!.hata).toBe("TypeError");
  });
  it("uuid7", () => {
    expect(uuid7()[14]).toBe("7");
  });
});
