import { describe, expect, it } from "vitest";
import { site } from "../lib/site";
import { ceviri, ceviriler } from "./index";

function anahtarlar(nesne: object, onek = ""): string[] {
  return Object.entries(nesne).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? anahtarlar(v, `${onek}${k}.`) : [`${onek}${k}`],
  );
}

function degerler(nesne: object): string[] {
  return Object.values(nesne).flatMap((v) =>
    typeof v === "object" && v !== null ? degerler(v) : [String(v)],
  );
}

describe("i18n", () => {
  it("site.config.json'daki diller çeviri tablosuyla birebir aynı", () => {
    expect(Object.keys(ceviriler).sort()).toEqual([...site.diller].sort());
    expect(site.diller).toContain(site.anaDil);
  });

  it("tr, en ve de aynı anahtarlara sahip", () => {
    const tr = anahtarlar(ceviri("tr")).sort();
    expect(anahtarlar(ceviri("en")).sort()).toEqual(tr);
    expect(anahtarlar(ceviri("de")).sort()).toEqual(tr);
  });

  it("hiçbir çeviri boş değil", () => {
    for (const dil of site.diller) {
      for (const metin of degerler(ceviri(dil))) expect(metin.trim()).not.toBe("");
    }
  });

  it("diller birbirinden farklı metin taşır (kopyalanmış çeviri yok)", () => {
    expect(ceviri("en").ana.baslik).not.toBe(ceviri("de").ana.baslik);
    expect(ceviri("tr").ana.baslik).not.toBe(ceviri("en").ana.baslik);
  });
});
