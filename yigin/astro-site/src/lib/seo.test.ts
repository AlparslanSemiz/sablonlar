import { describe, expect, it } from "vitest";
import { alternatifler, jsonLd, jsonLdMetni, ogYerel, sayfaUrl } from "./seo";

const kok = "https://ornek.example.com";

describe("sayfaUrl", () => {
  it("ana sayfa ve alt sayfa adresleri eğik çizgiyle biter", () => {
    expect(sayfaUrl({ kok, dil: "tr", yol: "" })).toBe(`${kok}/tr/`);
    expect(sayfaUrl({ kok, dil: "en", yol: "iletisim/" })).toBe(`${kok}/en/iletisim/`);
    expect(sayfaUrl({ kok, dil: "de", yol: "iletisim" })).toBe(`${kok}/de/iletisim/`);
  });
});

describe("alternatifler", () => {
  it("her dil ve x-default ana dilin adresini gösterir", () => {
    const liste = alternatifler({
      kok,
      diller: ["tr", "en", "de"],
      anaDil: "en",
      yol: "iletisim/",
    });
    expect(liste.map((a) => a.hreflang)).toEqual(["tr", "en", "de", "x-default"]);
    expect(liste.at(-1)?.href).toBe(`${kok}/en/iletisim/`);
  });

  it("ana dil sayfada yoksa x-default eklenmez", () => {
    const liste = alternatifler({ kok, diller: ["tr", "de"], anaDil: "en", yol: "" });
    expect(liste.map((a) => a.hreflang)).toEqual(["tr", "de"]);
  });
});

describe("ogYerel", () => {
  it("bilinen dilleri yerel koda çevirir, bilinmeyeni korur", () => {
    expect(ogYerel("tr")).toBe("tr_TR");
    expect(ogYerel("de")).toBe("de_DE");
    expect(ogYerel("fr")).toBe("fr");
  });
});

describe("jsonLd", () => {
  const girdi = { kok, dil: "tr", ad: "Site", baslik: "Başlık", aciklama: "Açıklama" };

  it("ana sayfa WebSite olur", () => {
    const v = jsonLd({ ...girdi, yol: "" });
    expect(v["@type"]).toBe("WebSite");
    expect(v.url).toBe(`${kok}/tr/`);
  });

  it("alt sayfa WebPage olur ve siteye bağlanır", () => {
    const v = jsonLd({ ...girdi, yol: "iletisim/" });
    expect(v["@type"]).toBe("WebPage");
    expect(v.url).toBe(`${kok}/tr/iletisim/`);
    expect((v.isPartOf as { "@type": string })["@type"]).toBe("WebSite");
  });
});

describe("jsonLdMetni", () => {
  it("geçerli JSON üretir ve script etiketini kapatamaz", () => {
    const metin = jsonLdMetni({ a: "</script><b>&x", b: "\u2028" });
    expect(metin).not.toContain("<");
    expect(metin).not.toContain(">");
    expect(JSON.parse(metin)).toEqual({ a: "</script><b>&x", b: "\u2028" });
  });
});
