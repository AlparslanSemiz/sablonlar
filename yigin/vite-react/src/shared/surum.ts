import { z } from "zod";
import { err, ok, type Result } from "./result.ts";

// Şemalardan önce: CSP altında zod JIT yoklaması ihlal üretir (docs/adr/0008). Tekrarı zararsız.
z.config({ jitless: true });

const SURUM_DESENI = /^(\d+)\.(\d+)\.(\d+)$/;

const SurumMetni = z.string().regex(SURUM_DESENI);

/** `public/surum.json`: çalışan sürüm ve desteklenen en eski sürüm (PWA min_version kontrolü). */
export const SurumBilgisiSchema = z.object({ version: SurumMetni, min_version: SurumMetni });
export type SurumBilgisi = z.infer<typeof SurumBilgisiSchema>;

export type SurumHatasi = "bozuk-json" | "yanlis-sema" | "min-asiyor";

type Surum = readonly [number, number, number];

export function surumAyristir(metin: string): Surum | null {
  const bulunan = SURUM_DESENI.exec(metin);
  if (bulunan === null) return null;
  return [Number(bulunan[1]), Number(bulunan[2]), Number(bulunan[3])];
}

/** a < b ise negatif, a = b ise 0, a > b ise pozitif; sürüm biçimi geçersizse null. */
export function surumKarsilastir(a: string, b: string): number | null {
  const x = surumAyristir(a);
  const y = surumAyristir(b);
  if (x === null || y === null) return null;
  for (let i = 0; i < 3; i++) {
    const fark = (x[i] ?? 0) - (y[i] ?? 0);
    if (fark !== 0) return fark;
  }
  return 0;
}

/** Çalışan sürüm desteklenen en eski sürümden eskiyse true: kullanıcı güncelleme yapmak zorundadır. */
export function guncellemeZorunlu(mevcut: string, minSurum: string): boolean {
  const fark = surumKarsilastir(mevcut, minSurum);
  return fark !== null && fark < 0;
}

/** `surum.json` metnini ayrıştırır; min_version, version'dan büyük olamaz (yayın hatası). */
export function surumBilgisiOku(metin: string): Result<SurumBilgisi, SurumHatasi> {
  let ham: unknown;
  try {
    ham = JSON.parse(metin);
  } catch {
    return err("bozuk-json");
  }
  const sonuc = SurumBilgisiSchema.safeParse(ham);
  if (!sonuc.success) return err("yanlis-sema");
  const { version, min_version } = sonuc.data;
  return guncellemeZorunlu(version, min_version) ? err("min-asiyor") : ok(sonuc.data);
}
