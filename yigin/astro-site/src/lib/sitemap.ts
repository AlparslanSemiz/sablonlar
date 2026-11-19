// Saf sitemap üretimi: hangi sayfaların haritaya gireceğini ve XML'i belirler. G/Ç yok (git tarihi
// dışarıdan verilir); noindex sayfalar haritaya HİÇ girmez (dist testi her iki yönü de denetler).
import { type Alternatif, alternatifler, sayfaUrl } from "./seo";

/** Haritaya girmeyen (noindex) sayfa dosyaları: sayfa adları `src/pages/[dil]/<ad>.astro`. */
export const NOINDEX_SAYFALAR: readonly string[] = ["impressum", "datenschutz"];

export interface HaritaGirdisi {
  /** Dil önekinden sonraki yol ("" ya da "iletisim/"). */
  yol: string;
  /** Sayfanın var olduğu diller. */
  diller: readonly string[];
  /** lastmod için bakılacak git yolları; `{dil}` dil koduyla değişir. */
  gitYollari: readonly string[];
}

export interface DosyaAnahtarlari {
  /** import.meta.glob("./[dil]/*.astro") anahtarları: "./[dil]/iletisim.astro". */
  sayfalar: readonly string[];
  /** import.meta.glob("../content/blog/<dil>/*.md") anahtarları: "../content/blog/tr/ilk-yazi.md". */
  blog: readonly string[];
  diller: readonly string[];
}

function sayfaAdi(anahtar: string): string | undefined {
  return /\/([^/]+)\.astro$/.exec(anahtar)?.[1];
}

function duzSayfalar(anahtarlar: DosyaAnahtarlari): HaritaGirdisi[] {
  const adlar = anahtarlar.sayfalar
    .map(sayfaAdi)
    .filter((ad): ad is string => ad !== undefined && !NOINDEX_SAYFALAR.includes(ad));
  return adlar
    .map((ad) => ({
      yol: ad === "index" ? "" : `${ad}/`,
      diller: anahtarlar.diller,
      gitYollari: [`src/pages/[dil]/${ad}.astro`, "src/i18n"],
    }))
    .sort((a, b) => a.yol.localeCompare(b.yol));
}

function blogGirdileri(anahtarlar: DosyaAnahtarlari): HaritaGirdisi[] {
  const yazilar = new Map<string, string[]>();
  for (const anahtar of anahtarlar.blog) {
    const eslesme = /\/blog\/([^/]+)\/([^/]+)\.md$/.exec(anahtar);
    if (!eslesme?.[1] || !eslesme[2]) continue;
    yazilar.set(eslesme[2], [...(yazilar.get(eslesme[2]) ?? []), eslesme[1]]);
  }
  if (yazilar.size === 0) return [];
  const dizin: HaritaGirdisi = {
    yol: "blog/",
    diller: anahtarlar.diller,
    gitYollari: ["src/pages/[dil]/blog/index.astro", "src/content/blog"],
  };
  const yazilarGirdisi = [...yazilar].sort().map(([slug, diller]) => ({
    yol: `blog/${slug}/`,
    diller: [...diller].sort(),
    gitYollari: [`src/content/blog/{dil}/${slug}.md`],
  }));
  return [dizin, ...yazilarGirdisi];
}

/** Sayfa ve blog dosyalarından harita girdilerini çıkarır (noindex sayfalar elenir). */
export function haritaGirdileri(anahtarlar: DosyaAnahtarlari): HaritaGirdisi[] {
  return [...duzSayfalar(anahtarlar), ...blogGirdileri(anahtarlar)];
}

export interface UrlKaydi {
  loc: string;
  lastmod?: string;
  alternatifler: Alternatif[];
}

export interface KayitAyari {
  kok: string;
  anaDil: string;
  /** Verilen git yolları için son değişiklik günü; tarihçe yoksa undefined döner (lastmod yazılmaz). */
  lastmod: (gitYollari: string[]) => string | undefined;
}

/** Her (girdi, dil) çifti için bir URL kaydı. */
export function urlKayitlari(girdiler: readonly HaritaGirdisi[], ayar: KayitAyari): UrlKaydi[] {
  return girdiler.flatMap((g) =>
    g.diller.map((dil) => {
      const gun = ayar.lastmod(g.gitYollari.map((y) => y.replace("{dil}", dil)));
      const kayit: UrlKaydi = {
        loc: sayfaUrl({ kok: ayar.kok, dil, yol: g.yol }),
        alternatifler: alternatifler({
          kok: ayar.kok,
          diller: g.diller,
          anaDil: ayar.anaDil,
          yol: g.yol,
        }),
      };
      return gun === undefined ? kayit : { ...kayit, lastmod: gun };
    }),
  );
}

const XML_KACIS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function xmlKacis(metin: string): string {
  return metin.replace(/[&<>"']/g, (c) => XML_KACIS[c] ?? c);
}

function urlXml(k: UrlKaydi): string {
  const satirlar = [`    <loc>${xmlKacis(k.loc)}</loc>`];
  if (k.lastmod !== undefined) satirlar.push(`    <lastmod>${k.lastmod}</lastmod>`);
  for (const a of k.alternatifler) {
    satirlar.push(
      `    <xhtml:link rel="alternate" hreflang="${xmlKacis(a.hreflang)}" href="${xmlKacis(a.href)}"/>`,
    );
  }
  return `  <url>\n${satirlar.join("\n")}\n  </url>`;
}

/** sitemap.xml gövdesi (hreflang karşılıklarıyla). */
export function sitemapXml(kayitlar: readonly UrlKaydi[]): string {
  const govde = kayitlar.map(urlXml).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${govde}\n</urlset>\n`;
}
