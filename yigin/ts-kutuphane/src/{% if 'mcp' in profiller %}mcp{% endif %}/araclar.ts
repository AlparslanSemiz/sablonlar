// MCP araçları: kenarda zod ile ayrıştırır (kural 5), çekirdeği çağırır, sonucu düz veriyle döner.
// Açıklamalar modele giden metindir: talimat, gizli yönerge ya da başka araca yönlendirme yazılmaz
// (araç zehirleme; RISKS.md). Değişiklik docs/mcp-araclar.json anlık görüntüsünde gözden geçirilir.
import type { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod";
import { slugla } from "../features/metin/core.js";

/** Tek bir araç girdisindeki metnin en çok uzunluğu (kaynak tüketimini sınırlar). */
export const EN_UZUN_GIRDI = 10_000;

const SluglaGirdi = z.object({
  metin: z.string().max(EN_UZUN_GIRDI).describe("Slug'a çevrilecek metin"),
  enUzun: z
    .number()
    .int()
    .min(1)
    .max(200)
    .optional()
    .describe("Slug'ın en çok karakter sayısı (öntanım 80)"),
});
const SluglaCikti = z.object({ slug: z.string() });

export function araclariKaydet(sunucu: McpServer): void {
  sunucu.registerTool(
    "slugla",
    {
      title: "Slug üret",
      description:
        "Metni URL'de kullanılabilir slug'a çevirir (küçük harf, ASCII, tire). Yan etkisi yoktur.",
      inputSchema: SluglaGirdi,
      outputSchema: SluglaCikti,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ metin, enUzun }) => {
      const sonuc = slugla(metin, enUzun);
      if (!sonuc.ok) {
        return {
          isError: true,
          content: [{ type: "text", text: `slug üretilemedi: ${sonuc.error}` }],
        };
      }
      const cikti = { slug: sonuc.value };
      return { content: [{ type: "text", text: JSON.stringify(cikti) }], structuredContent: cikti };
    },
  );
}
