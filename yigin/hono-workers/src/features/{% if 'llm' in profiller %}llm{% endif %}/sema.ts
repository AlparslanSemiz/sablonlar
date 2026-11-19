import { z } from "zod";
import { err, ok, type Result } from "../../shared/result";

// Modelin çıktısı güvenilmez girdidir: JSON olmalı ve şemaya uymalı; aksi reddedilir.
export const OZET_EN_COK = 200;
const ETIKET_EN_COK = 5;

const ozetSemasi = z.object({
  ozet: z.string().min(1).max(OZET_EN_COK),
  etiketler: z.array(z.string().min(1).max(30)).max(ETIKET_EN_COK),
});

export type OzetCiktisi = z.infer<typeof ozetSemasi>;

// Modeller JSON'u çoğu kez ```json çitiyle sarar; çit tolere edilir, başka süs edilmez.
function citiSoy(metin: string): string {
  const eslesme = /^```(?:json)?\s*([\s\S]*?)\s*```$/.exec(metin.trim());
  return eslesme?.[1] ?? metin;
}

export function ciktiyiDogrula(metin: string): Result<OzetCiktisi, "gecersiz_cikti"> {
  let ham: unknown;
  try {
    ham = JSON.parse(citiSoy(metin));
  } catch {
    return err("gecersiz_cikti");
  }
  const sonuc = ozetSemasi.safeParse(ham);
  return sonuc.success ? ok(sonuc.data) : err("gecersiz_cikti");
}
