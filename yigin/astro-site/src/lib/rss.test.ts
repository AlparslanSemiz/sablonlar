import { describe, expect, it } from "vitest";
import { type RssKanal, type RssOgesi, rssXml } from "./rss";

const kanal: RssKanal = {
  baslik: "Blog | ornek",
  aciklama: "Yazılar & duyurular",
  baglanti: "https://ornek.example.com/tr/blog/",
  kendi: "https://ornek.example.com/tr/rss.xml",
  dil: "tr",
};
const eski: RssOgesi = {
  baslik: "Eski <yazı>",
  aciklama: "açıklama",
  baglanti: "https://ornek.example.com/tr/blog/eski/",
  tarih: new Date("2026-01-02T00:00:00Z"),
};
const yeni: RssOgesi = {
  baslik: "Yeni",
  aciklama: "yeni açıklama",
  baglanti: "https://ornek.example.com/tr/blog/yeni/",
  tarih: new Date("2026-03-04T00:00:00Z"),
};

describe("rssXml", () => {
  it("geçerli RSS 2.0 iskeleti ve atom self bağlantısı üretir", () => {
    const xml = rssXml(kanal, [eski]);
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<rss version="2.0"/);
    expect(xml).toContain("<language>tr</language>");
    expect(xml).toContain('<atom:link href="https://ornek.example.com/tr/rss.xml" rel="self"');
    expect(xml.match(/<item>/g)).toHaveLength(1);
  });

  it("öğeler yeniden eskiye sıralanır; lastBuildDate en yeni öğenin tarihidir", () => {
    const xml = rssXml(kanal, [eski, yeni]);
    expect(xml.indexOf("Yeni")).toBeLessThan(xml.indexOf("Eski"));
    expect(xml).toContain("<lastBuildDate>Wed, 04 Mar 2026 00:00:00 GMT</lastBuildDate>");
    expect(xml).toContain("<pubDate>Fri, 02 Jan 2026 00:00:00 GMT</pubDate>");
  });

  it("özel karakterler kaçışlanır", () => {
    const xml = rssXml(kanal, [eski]);
    expect(xml).toContain("<title>Eski &lt;yazı&gt;</title>");
    expect(xml).toContain("Yazılar &amp; duyurular");
  });

  it("öğe yoksa lastBuildDate yazılmaz ve öğe çıkmaz", () => {
    const xml = rssXml(kanal, []);
    expect(xml).not.toContain("lastBuildDate");
    expect(xml).not.toContain("<item>");
  });

  it("aynı girdi aynı çıktıyı verir (derleme zamanı yok)", () => {
    expect(rssXml(kanal, [eski, yeni])).toBe(rssXml(kanal, [yeni, eski]));
  });
});
