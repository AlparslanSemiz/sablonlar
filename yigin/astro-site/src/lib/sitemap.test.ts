import { describe, expect, it } from "vitest";
import { haritaGirdileri, NOINDEX_SAYFALAR, sitemapXml, urlKayitlari } from "./sitemap";

const diller = ["tr", "en", "de"];
const sayfalar = [
  "./[dil]/index.astro",
  "./[dil]/iletisim.astro",
  "./[dil]/impressum.astro",
  "./[dil]/datenschutz.astro",
];

describe("haritaGirdileri", () => {
  it("noindex sayfalar (impressum, datenschutz) haritaya girmez", () => {
    const yollar = haritaGirdileri({ sayfalar, blog: [], diller }).map((g) => g.yol);
    expect(yollar).toEqual(["", "iletisim/"]);
    expect(NOINDEX_SAYFALAR).toEqual(["impressum", "datenschutz"]);
  });

  it("blog yazıları dil başına gruplanır; yazı yoksa blog girdisi çıkmaz", () => {
    const blog = [
      "../content/blog/tr/ilk-yazi.md",
      "../content/blog/en/ilk-yazi.md",
      "../content/blog/tr/ikinci.md",
    ];
    const girdiler = haritaGirdileri({ sayfalar: [], blog, diller });
    expect(girdiler.map((g) => g.yol)).toEqual(["blog/", "blog/ikinci/", "blog/ilk-yazi/"]);
    expect(girdiler[1]?.diller).toEqual(["tr"]);
    expect(girdiler[2]?.diller).toEqual(["en", "tr"]);
    expect(haritaGirdileri({ sayfalar: [], blog: [], diller })).toEqual([]);
  });
});

describe("urlKayitlari ve sitemapXml", () => {
  const girdiler = haritaGirdileri({ sayfalar, blog: [], diller });
  const kok = "https://ornek.example.com";

  it("lastmod git'ten gelir; yol {dil} yer tutucusunu doldurur", () => {
    const sorulan: string[][] = [];
    const kayitlar = urlKayitlari(
      haritaGirdileri({ sayfalar: [], blog: ["../content/blog/tr/a.md"], diller }),
      {
        kok,
        anaDil: "tr",
        lastmod: (yollar) => {
          sorulan.push(yollar);
          return "2026-05-06";
        },
      },
    );
    expect(sorulan).toContainEqual(["src/content/blog/tr/a.md"]);
    expect(kayitlar.every((k) => k.lastmod === "2026-05-06")).toBe(true);
  });

  it("tarihçe yoksa lastmod hiç yazılmaz", () => {
    const xml = sitemapXml(urlKayitlari(girdiler, { kok, anaDil: "tr", lastmod: () => undefined }));
    expect(xml).not.toContain("<lastmod>");
    expect(xml).toContain(`<loc>${kok}/tr/</loc>`);
  });

  it("her URL için hreflang ve x-default alternatifleri yazılır; noindex sayfa yok", () => {
    const xml = sitemapXml(
      urlKayitlari(girdiler, { kok, anaDil: "en", lastmod: () => "2026-01-01" }),
    );
    expect(xml).toContain('hreflang="x-default" href="https://ornek.example.com/en/iletisim/"');
    expect(xml).toContain("<lastmod>2026-01-01</lastmod>");
    expect(xml).not.toContain("impressum");
    expect(xml).not.toContain("datenschutz");
    expect(xml.match(/<url>/g)).toHaveLength(6);
  });

  it("özel karakterler XML'de kaçışlanır", () => {
    const xml = sitemapXml([{ loc: "https://x.example.com/?a=1&b=2", alternatifler: [] }]);
    expect(xml).toContain("a=1&amp;b=2");
  });
});
