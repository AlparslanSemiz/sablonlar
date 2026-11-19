// SEO iskeleti: derlenmiş sitenin (dist/) her sayfasını denetler. Eşikler .kapi-esikler.toml'dan
// (kaynak: ortak/esikler.toml) okunur; elle yazılmış sayı yoktur. Derleme: `npm run build`.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIST = join(import.meta.dirname, "..", "..", "dist");

function esik(anahtar: string): number {
  const metin = readFileSync(join(import.meta.dirname, "..", "..", ".kapi-esikler.toml"), "utf8");
  const eslesme = new RegExp(`^${anahtar}\\s*=\\s*(\\d+)\\s*$`, "m").exec(metin);
  if (!eslesme?.[1]) throw new Error(`.kapi-esikler.toml içinde ${anahtar} yok`);
  return Number(eslesme[1]);
}

function htmlDosyalari(dizin: string): string[] {
  return readdirSync(dizin).flatMap((ad) => {
    const yol = join(dizin, ad);
    if (statSync(yol).isDirectory()) return htmlDosyalari(yol);
    return yol.endsWith(".html") ? [yol] : [];
  });
}

const noindex = (html: string): boolean =>
  /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html);
const baslik = (html: string): string | undefined => /<title>([^<]*)<\/title>/i.exec(html)?.[1];
const aciklama = (html: string): string | undefined =>
  /<meta[^>]+name="description"[^>]+content="([^"]*)"/i.exec(html)?.[1];

describe("dist/ SEO", () => {
  it("derleme çıktısı var (önce `npm run build`)", () => {
    expect(existsSync(DIST), "dist/ yok: önce npm run build").toBe(true);
    expect(htmlDosyalari(DIST).length).toBeGreaterThan(0);
  });

  const sayfalar = existsSync(DIST) ? htmlDosyalari(DIST) : [];
  for (const dosya of sayfalar) {
    const ad = dosya.slice(DIST.length + 1);
    it(`${ad}: html lang, title ve description sınırları`, () => {
      const html = readFileSync(dosya, "utf8");
      expect(html, "html lang yok").toMatch(/<html[^>]+lang="[a-z]{2}"/i);
      if (noindex(html)) return;
      const b = baslik(html);
      expect(b, "title yok").toBeTruthy();
      expect(b?.length ?? 0, "title çok uzun").toBeLessThanOrEqual(esik("seo_title"));
      const a = aciklama(html);
      expect(a, "meta description yok ya da boş").toBeTruthy();
      expect(a?.length ?? 0, "description çok uzun").toBeLessThanOrEqual(esik("seo_aciklama"));
    });
  }
});
