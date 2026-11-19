import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { err, ok } from "../../shared/result";
import type { ButceDeposu, Saglayici } from "./core";
import { ozetle } from "./use-cases";

// Küçük eval seti: evals/ozet.jsonl (girdi + KAYITLI model yanıtı + beklenen). Sahte sağlayıcı
// kayıtlı yanıtı verir; ağ yok. Ölçülen: istem + şema + çıktı doğrulama hattı. Gerçek modeli
// ölçmek için yanıtlar elle yeniden kaydedilir (README "Eval"). Eşik: ortak/esikler.toml `llm_eval`
// (vitest.config.ts `LLM_EVAL_ESIK` olarak verir).
const KayitSemasi = z.object({
  id: z.string(),
  girdi: z.string(),
  yanit: z.string(),
  beklenen: z.object({ etiketler: z.array(z.string()), ozet_en_cok: z.number() }),
});
type Kayit = z.infer<typeof KayitSemasi>;

const kayitlar: Kayit[] = readFileSync(
  resolve(import.meta.dirname, "../../../evals/ozet.jsonl"),
  "utf8",
)
  .split("\n")
  .filter((satir) => satir.trim() !== "")
  .map((satir) => KayitSemasi.parse(JSON.parse(satir)));

const SINIRSIZ: ButceDeposu = {
  rezerve: async () => true,
  duzelt: async () => undefined,
  oku: async () => ({ istek: 0, token: 0 }),
};
const TAVAN = { gunlukIstek: 1000, gunlukToken: 1_000_000, maksCiktiToken: 400 };

function kayitliSaglayici(yanitla: (kayit: Kayit) => string): Saglayici {
  return {
    async tamamla(istek) {
      const kayit = kayitlar.find((k) => istek.kullanici.includes(k.girdi));
      if (kayit === undefined) return err("saglayici_hatasi");
      return ok({ metin: yanitla(kayit), girdiToken: 10, ciktiToken: 10 });
    },
  };
}

async function dogruluk(saglayici: Saglayici): Promise<number> {
  let dogru = 0;
  for (const kayit of kayitlar) {
    const deps = { saglayici, butce: SINIRSIZ, tavan: TAVAN, now: () => new Date() };
    const sonuc = await ozetle(deps, kayit.girdi);
    if (!sonuc.ok) continue;
    const etiketler = kayit.beklenen.etiketler.every((e) => sonuc.value.etiketler.includes(e));
    if (etiketler && sonuc.value.ozet.length <= kayit.beklenen.ozet_en_cok) dogru++;
  }
  return Math.round((dogru / kayitlar.length) * 100);
}

describe("LLM eval", () => {
  it("eval seti yeterince büyük", () => {
    expect(kayitlar.length).toBeGreaterThanOrEqual(10);
  });

  it("kayıtlı yanıtlarda doğruluk eşiğin altına düşmez", async () => {
    const esik = Number(process.env.LLM_EVAL_ESIK);
    if (!Number.isFinite(esik)) throw new Error("LLM_EVAL_ESIK tanımsız (vitest.config.ts)");
    const sonuc = await dogruluk(kayitliSaglayici((k) => k.yanit));
    if (sonuc < esik) throw new Error(`LLM eval doğruluğu %${sonuc} < eşik %${esik}`);
    expect(sonuc).toBeGreaterThanOrEqual(esik);
  });

  it("değerlendirici duyarlıdır: bozuk yanıtlar %0 alır (eval boş yeşil olamaz)", async () => {
    expect(await dogruluk(kayitliSaglayici(() => "JSON değil"))).toBe(0);
    expect(
      await dogruluk(kayitliSaglayici(() => JSON.stringify({ ozet: "x", etiketler: [] }))),
    ).toBe(0);
  });
});
