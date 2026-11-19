// SEO denetimi: derlenmiş sitenin (dist/) her sayfasını inceler. Eşikler .kapi-esikler.toml'dan
// (kaynak: ortak/esikler.toml) okunur; elle yazılmış sayı yoktur. Derleme: `npm run build`.
// Kapsam: canonical, hreflang (+ x-default), title/description sınırı, OG/Twitter, geçerli JSON-LD (application/ld+json),
// noindex sayfaların sitemap'te olmaması, sitemap lastmod, robots.txt ve satır içi script/stil yokluğu.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const KOK = join(import.meta.dirname, "..", "..");
const DIST = join(KOK, "dist");
const site = JSON.parse(readFileSync(join(KOK, "site.config.json"), "utf8")) as {
  alanAdi: string;
  anaDil: string;
  diller: string[];
};
const ORIGIN = `https://${site.alanAdi}`;

function esik(anahtar: string): number {
  const metin = readFileSync(join(KOK, ".kapi-esikler.toml"), "utf8");
  const eslesme = new RegExp(`^${anahtar}\\s*=\\s*(\\d+)\\s*$`, "m").exec(metin);
  if (!eslesme?.[1]) throw new Error(`.kapi-esikler.toml içinde ${anahtar} yok`);
  return Number(eslesme[1]);
}

function dosyalar(dizin: string, uzanti: string): string[] {
  return readdirSync(dizin).flatMap((ad) => {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) return dosyalar(yol, uzanti);
    return yol.endsWith(uzanti) ? [yol] : [];
  });
}

const kacis = (m: string): string =>
  m
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&");

/** Verilen etiketin her örneği için öznitelik haritası. */
function etiketler(html: string, ad: string): Record<string, string>[] {
  return [...html.matchAll(new RegExp(`<${ad}\\b([^>]*)>`, "gi"))].map((e) => {
    const oznitelikler: Record<string, string> = {};
    for (const o of (e[1] ?? "").matchAll(/([\w:-]+)="([^"]*)"/g)) {
      oznitelikler[(o[1] ?? "").toLowerCase()] = kacis(o[2] ?? "");
    }
    return oznitelikler;
  });
}

const meta = (html: string, anahtar: "name" | "property", deger: string): string | undefined =>
  etiketler(html, "meta").find((m) => m[anahtar] === deger)?.content;
const noindex = (html: string): boolean => (meta(html, "name", "robots") ?? "").includes("noindex");
const baslik = (html: string): string | undefined =>
  /<title>([^<]*)<\/title>/i.exec(html)?.[1] === undefined
    ? undefined
    : kacis(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
const yolu = (dosya: string): string =>
  dosya
    .slice(DIST.length + 1)
    .replace(/index\.html$/, "")
    .replace(/\.html$/, "");
const okuHtml = (dosya: string): string => readFileSync(dosya, "utf8");

const sayfalar = existsSync(DIST) ? dosyalar(DIST, ".html") : [];
const indekslenen = sayfalar.filter((d) => !noindex(okuHtml(d)));
const noindexSayfalar = sayfalar.filter((d) => noindex(okuHtml(d)));
const sitemap = existsSync(join(DIST, "sitemap.xml"))
  ? readFileSync(join(DIST, "sitemap.xml"), "utf8")
  : "";
const sitemapKonumlari = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? "");

describe("dist/ derlemesi", () => {
  it("derleme çıktısı var (önce `npm run build`)", () => {
    expect(existsSync(DIST), "dist/ yok: önce npm run build").toBe(true);
    expect(sayfalar.length).toBeGreaterThan(0);
  });

  it("her dil için ana sayfa ve iletişim dizinlenir; Impressum ve Datenschutz noindex", () => {
    for (const dil of site.diller) {
      for (const yol of ["", "iletisim/"]) {
        expect(indekslenen.map(yolu), `${dil}/${yol} yok ya da noindex`).toContain(`${dil}/${yol}`);
      }
      for (const yol of ["impressum/", "datenschutz/"]) {
        expect(noindexSayfalar.map(yolu), `${dil}/${yol} noindex değil`).toContain(`${dil}/${yol}`);
      }
    }
  });
});

describe("indekslenen sayfalar", () => {
  for (const dosya of indekslenen.filter((d) => yolu(d) !== "")) {
    const ad = yolu(dosya);
    const html = okuHtml(dosya);

    it(`${ad}: html lang, title ve description sınırları`, () => {
      expect(html, "html lang yok").toMatch(/<html[^>]+lang="[a-z]{2}"/i);
      const b = baslik(html);
      expect(b, "title yok").toBeTruthy();
      expect(b?.length ?? 0, "title çok uzun").toBeLessThanOrEqual(esik("seo_title"));
      const a = meta(html, "name", "description");
      expect(a, "meta description yok ya da boş").toBeTruthy();
      expect(a?.length ?? 0, "description çok uzun").toBeLessThanOrEqual(esik("seo_aciklama"));
    });

    it(`${ad}: canonical kendi adresi; hreflang tüm diller + x-default ve hedefleri var`, () => {
      const kanonik = etiketler(html, "link").find((l) => l.rel === "canonical")?.href;
      expect(kanonik, "canonical yok").toBe(`${ORIGIN}/${ad}`);
      const alt = etiketler(html, "link").filter((l) => l.rel === "alternate" && l.hreflang);
      const diller = alt.map((l) => l.hreflang);
      for (const dil of [...site.diller, "x-default"])
        expect(diller, `hreflang ${dil} yok`).toContain(dil);
      for (const l of alt) {
        const hedef = (l.href ?? "").replace(`${ORIGIN}/`, "");
        expect(existsSync(join(DIST, hedef, "index.html")), `hreflang hedefi yok: ${l.href}`).toBe(
          true,
        );
      }
      const varsayilan = alt.find((l) => l.hreflang === "x-default")?.href;
      expect(varsayilan, "x-default ana dili göstermeli").toContain(`/${site.anaDil}/`);
    });

    it(`${ad}: Open Graph, Twitter ve og:image dosyası`, () => {
      for (const p of ["og:title", "og:description", "og:image", "og:url"]) {
        expect(meta(html, "property", p), `${p} yok`).toBeTruthy();
      }
      expect(meta(html, "name", "twitter:card"), "twitter:card yok").toBeTruthy();
      const resim = meta(html, "property", "og:image") ?? "";
      expect(resim.startsWith(`${ORIGIN}/`), `og:image mutlak değil: ${resim}`).toBe(true);
      expect(
        existsSync(join(DIST, resim.replace(`${ORIGIN}/`, ""))),
        `og:image dosyası yok: ${resim}`,
      ).toBe(true);
    });

    it(`${ad}: JSON-LD geçerli JSON ve schema.org bağlamı taşır`, () => {
      const bloklar = [
        ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
      ];
      expect(bloklar.length, "JSON-LD yok").toBeGreaterThan(0);
      for (const b of bloklar) {
        const veri = JSON.parse(b[1] ?? "") as Record<string, unknown>;
        expect(veri["@context"]).toBe("https://schema.org");
        expect(veri["@type"] ?? veri["@graph"]).toBeTruthy();
      }
    });
  }
});

describe("sitemap.xml ve robots.txt", () => {
  it("noindex sayfa sitemap'te yok", () => {
    for (const dosya of noindexSayfalar) {
      const adres = `${ORIGIN}/${yolu(dosya)}`;
      expect(sitemapKonumlari, `noindex sayfa sitemap'te: ${adres}`).not.toContain(adres);
    }
  });

  it("her indekslenen sayfa sitemap'te; her sitemap adresi var olan, dizinlenen bir sayfa", () => {
    const beklenen = indekslenen
      .map(yolu)
      .filter((y) => y !== "")
      .map((y) => `${ORIGIN}/${y}`);
    expect([...sitemapKonumlari].sort()).toEqual(beklenen.sort());
  });

  it("lastmod git tarihinden: tarihçe varsa YYYY-MM-DD, yoksa hiç yazılmaz", () => {
    let gun = "";
    try {
      gun = execFileSync("git", ["log", "-1", "--format=%cs", "--", "src/i18n"], {
        cwd: KOK,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      gun = "";
    }
    const lastmodlar = [...sitemap.matchAll(/<lastmod>([^<]*)<\/lastmod>/g)].map((m) => m[1] ?? "");
    for (const l of lastmodlar) expect(l).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    if (gun === "") expect(lastmodlar, "tarihçe yokken lastmod yazılmış").toEqual([]);
    else expect(lastmodlar.length, "tarihçe var ama lastmod yok").toBeGreaterThan(0);
  });

  it("robots.txt var, sitemap'i bildirir ve siteyi kapatmaz", () => {
    const yol = join(DIST, "robots.txt");
    expect(existsSync(yol), "robots.txt yok").toBe(true);
    const metin = readFileSync(yol, "utf8");
    expect(metin).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    expect(metin).not.toMatch(/^Disallow:\s*\/\s*$/m);
  });
});

describe("CSP uyumu: satır içi çalıştırılabilir içerik yok", () => {
  for (const dosya of sayfalar) {
    it(`${dosya.slice(DIST.length + 1)}: satır içi script, stil, olay işleyicisi ve data: URL yok`, () => {
      const html = okuHtml(dosya);
      for (const s of html.matchAll(/<script\b([^>]*)>/gi)) {
        const oz = s[1] ?? "";
        const veriBlogu = /type="application\/ld\+json"/.test(oz);
        expect(veriBlogu || /\bsrc="/.test(oz), `satır içi script: <script${oz}>`).toBe(true);
      }
      expect(html, "satır içi <style>").not.toMatch(/<style\b/i);
      expect(html, "style özniteliği").not.toMatch(/\sstyle="/i);
      expect(html, "olay işleyicisi özniteliği").not.toMatch(/\son[a-z]+="/i);
      expect(html, "javascript: URL").not.toMatch(/javascript:/i);
      expect(html, "data: URL").not.toMatch(/(src|href)="data:/i);
    });
  }
});
