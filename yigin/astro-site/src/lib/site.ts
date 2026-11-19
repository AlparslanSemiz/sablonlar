// Tek yapılandırma okuyucusu: site.config.json (alan adı, ana dil, diller, yasal bilgiler).
// Başka hiçbir yerde alan adı ya da yasal bilgi yazılmaz.
import yapilandirma from "../../site.config.json";

export type Dil = "tr" | "en" | "de";

export const site = {
  ad: yapilandirma.ad,
  alanAdi: yapilandirma.alanAdi,
  anaDil: yapilandirma.anaDil as Dil,
  diller: yapilandirma.diller as Dil[],
  yasal: yapilandirma.yasal,
};

/** Sitenin kökü (sonda eğik çizgi yok). */
export const kok = `https://${site.alanAdi}`;

/** `[dil]` dinamik yolu için getStaticPaths çıktısı: her dil bir sayfa kümesi üretir. */
export function dilYollari(): { params: { dil: Dil } }[] {
  return site.diller.map((dil) => ({ params: { dil } }));
}
