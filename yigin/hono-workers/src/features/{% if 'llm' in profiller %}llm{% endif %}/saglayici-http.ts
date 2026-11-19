import { z } from "zod";
import { err, ok } from "../../shared/result";
import type { Saglayici } from "./core";

// Tek sağlayıcı adaptörü: OpenAI uyumlu `POST <baseUrl>/chat/completions`. Başka sağlayıcıya
// geçmek yalnız bu dosyayı değiştirir (port: core.ts `Saglayici`). Anahtar yalnız `Authorization`
// başlığına konur; log, hata ve yanıt gövdesine girmez.
type FetchFn = (girdi: string, init: RequestInit) => Promise<Response>;

export type HttpSaglayiciAyari = {
  baseUrl: string;
  apiKey: string;
  model: string;
  fetchFn: FetchFn;
  zamanAsimiMs: number;
};

const YanitSemasi = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1),
  usage: z.object({ prompt_tokens: z.number().int(), completion_tokens: z.number().int() }),
});

export function createHttpSaglayici(ayar: HttpSaglayiciAyari): Saglayici {
  const url = `${ayar.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  return {
    async tamamla(istek) {
      let yanit: Response;
      try {
        yanit = await ayar.fetchFn(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${ayar.apiKey}`,
          },
          body: JSON.stringify({
            model: ayar.model,
            max_tokens: istek.maksCiktiToken,
            messages: [
              { role: "system", content: istek.sistem },
              { role: "user", content: istek.kullanici },
            ],
          }),
          signal: AbortSignal.timeout(ayar.zamanAsimiMs),
        });
      } catch (hata) {
        return err(
          hata instanceof Error && hata.name === "TimeoutError"
            ? "zaman_asimi"
            : "saglayici_hatasi",
        );
      }
      if (!yanit.ok) return err("saglayici_hatasi");
      const govde = YanitSemasi.safeParse(await yanit.json().catch(() => undefined));
      if (!govde.success) return err("gecersiz_yanit");
      const [ilk] = govde.data.choices;
      return ok({
        metin: ilk?.message.content ?? "",
        girdiToken: govde.data.usage.prompt_tokens,
        ciktiToken: govde.data.usage.completion_tokens,
      });
    },
  };
}
