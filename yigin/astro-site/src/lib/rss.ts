// Saf RSS 2.0 üretimi (blog modülü): kanal ve öğelerden XML. G/Ç yok; tarih öğelerden gelir
// (derleme zamanı yazılmaz), böylece çıktı aynı girdiyle her seferinde aynıdır.

export interface RssOgesi {
  baslik: string;
  aciklama: string;
  /** Mutlak adres. */
  baglanti: string;
  tarih: Date;
}

export interface RssKanal {
  baslik: string;
  aciklama: string;
  /** Sitenin bu dildeki mutlak adresi. */
  baglanti: string;
  /** Bu RSS dosyasının mutlak adresi (atom:link self). */
  kendi: string;
  dil: string;
}

const KACIS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function kacis(metin: string): string {
  return metin.replace(/[&<>"']/g, (c) => KACIS[c] ?? c);
}

function ogeXml(o: RssOgesi): string {
  return [
    "    <item>",
    `      <title>${kacis(o.baslik)}</title>`,
    `      <link>${kacis(o.baglanti)}</link>`,
    `      <guid isPermaLink="true">${kacis(o.baglanti)}</guid>`,
    `      <pubDate>${o.tarih.toUTCString()}</pubDate>`,
    `      <description>${kacis(o.aciklama)}</description>`,
    "    </item>",
  ].join("\n");
}

/** RSS 2.0 belgesi; öğeler en yeniden eskiye sıralanır. */
export function rssXml(kanal: RssKanal, ogeler: readonly RssOgesi[]): string {
  const sirali = [...ogeler].sort((a, b) => b.tarih.getTime() - a.tarih.getTime());
  const son =
    sirali[0] === undefined
      ? []
      : [`    <lastBuildDate>${sirali[0].tarih.toUTCString()}</lastBuildDate>`];
  const ust = [
    `    <title>${kacis(kanal.baslik)}</title>`,
    `    <link>${kacis(kanal.baglanti)}</link>`,
    `    <description>${kacis(kanal.aciklama)}</description>`,
    `    <language>${kacis(kanal.dil)}</language>`,
    `    <atom:link href="${kacis(kanal.kendi)}" rel="self" type="application/rss+xml"/>`,
    ...son,
  ];
  const govde = [...ust, ...sirali.map(ogeXml)].join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n${govde}\n  </channel>\n</rss>\n`;
}
