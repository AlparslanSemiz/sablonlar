// Uzak D1 yedeği: `wrangler d1 export` komutunu kurar (çalıştırmaz; scripts/db-yedek.mjs çalıştırır).
// Dosya adı ortam ve UTC zaman damgası taşır, eski yedeğin üzerine yazılmaz. Dışa aktarma sürerken
// veritabanı diğer istekleri bekletir: trafiğin az olduğu saatte al (ADR 0012).

const ORTAMLAR = ["staging", "production"] as const;
type Ortam = (typeof ORTAMLAR)[number];

function ortamMi(deger: string): deger is Ortam {
  return (ORTAMLAR as readonly string[]).includes(deger);
}

export function yedekDosyasi(ortam: Ortam, simdi: Date): string {
  const damga = simdi
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  return `yedek/${ortam}-${damga}.sql`;
}

export function yedekKomutu(ortam: string, simdi: Date): string[] {
  if (!ortamMi(ortam)) throw new Error(`ortam staging ya da production olmalı: ${ortam}`);
  const cikti = yedekDosyasi(ortam, simdi);
  return ["wrangler", "d1", "export", "DB", "--remote", "--env", ortam, "--output", cikti];
}
