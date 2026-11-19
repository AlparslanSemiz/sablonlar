// Saf SEO yardımcıları: kanonik URL, hreflang karşılıkları, JSON-LD. Astro'ya bağımlı değildir.

export interface Alternatif {
  hreflang: string;
  href: string;
}

export interface SayfaKonumu {
  kok: string;
  dil: string;
  /** Dil önekinden sonraki yol: "" (ana sayfa) ya da "iletisim/" gibi, sonda eğik çizgi. */
  yol: string;
}

export interface AlternatifGirdisi {
  kok: string;
  /** Sayfanın var olduğu diller. */
  diller: readonly string[];
  anaDil: string;
  yol: string;
}

/** Sayfanın mutlak ve kanonik adresi (`https://alan/dil/yol/`). */
export function sayfaUrl({ kok, dil, yol }: SayfaKonumu): string {
  const duzgun = yol === "" || yol.endsWith("/") ? yol : `${yol}/`;
  return `${kok}/${dil}/${duzgun}`;
}

/** Her dil için hreflang + x-default (ana dilin adresi). Ana dil sayfada yoksa x-default eklenmez. */
export function alternatifler({ kok, diller, anaDil, yol }: AlternatifGirdisi): Alternatif[] {
  const liste = diller.map((dil) => ({ hreflang: dil, href: sayfaUrl({ kok, dil, yol }) }));
  if (!diller.includes(anaDil)) return liste;
  return [...liste, { hreflang: "x-default", href: sayfaUrl({ kok, dil: anaDil, yol }) }];
}

const OG_YEREL: Record<string, string> = { tr: "tr_TR", en: "en_US", de: "de_DE" };

/** Open Graph yerel kodu (tr -> tr_TR); bilinmeyen dil olduğu gibi döner. */
export function ogYerel(dil: string): string {
  return OG_YEREL[dil] ?? dil;
}

export interface JsonLdGirdisi {
  kok: string;
  dil: string;
  yol: string;
  ad: string;
  baslik: string;
  aciklama: string;
}

/** schema.org: ana sayfa WebSite, diğerleri WebPage (isPartOf ile siteye bağlı). */
export function jsonLd(g: JsonLdGirdisi): Record<string, unknown> {
  const url = sayfaUrl({ kok: g.kok, dil: g.dil, yol: g.yol });
  const siteDugumu = {
    "@type": "WebSite",
    name: g.ad,
    url: `${g.kok}/${g.dil}/`,
    inLanguage: g.dil,
  };
  if (g.yol === "") {
    return { "@context": "https://schema.org", ...siteDugumu, description: g.aciklama };
  }
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: g.baslik,
    description: g.aciklama,
    url,
    inLanguage: g.dil,
    isPartOf: siteDugumu,
  };
}

const KACIS: Record<string, string> = {
  "<": "\\u003c",
  ">": "\\u003e",
  "&": "\\u0026",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

/** `<script type="application/ld+json">` içine güvenle gömülecek JSON (etiketi kapatamaz). */
export function jsonLdMetni(veri: unknown): string {
  return JSON.stringify(veri).replace(/[<>&\u2028\u2029]/g, (c) => KACIS[c] ?? c);
}
