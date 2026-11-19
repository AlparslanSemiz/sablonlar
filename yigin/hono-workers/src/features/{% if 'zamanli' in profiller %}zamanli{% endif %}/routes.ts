import { type Context, Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../../platform/app-env";
import { AppError } from "../../shared/errors";
import { sirEsit } from "./core";
import { telegramGuncellemesi, type ZamanliDeps } from "./use-cases";

// Telegram'ın gönderdiği güncellemenin yalnız ihtiyaç duyulan alanları; gerisi yok sayılır.
const GuncellemeSemasi = z.object({
  message: z
    .object({
      text: z.string().optional(),
      chat: z.object({ id: z.union([z.number(), z.string()]) }),
    })
    .optional(),
});

const SIR_BASLIGI = "x-telegram-bot-api-secret-token";

export function createZamanliRouter(depsFor: (c: Context<AppEnv>) => ZamanliDeps) {
  const router = new Hono<AppEnv>();

  // Telegram `setWebhook`'a verilen `secret_token`, her istekte bu başlıkla gelir. Sır tanımlı
  // değilse uç kapalıdır (404); yanlışsa 401. Sır sabit zamanlı karşılaştırılır.
  router.post("/telegram", async (c) => {
    const env = c.var.env;
    if (env.TELEGRAM_WEBHOOK_SECRET === undefined)
      throw new AppError(404, "not-found", "Bulunamadı");
    if (!sirEsit(c.req.header(SIR_BASLIGI), env.TELEGRAM_WEBHOOK_SECRET)) {
      throw new AppError(401, "gecersiz-webhook-sirri", "Geçersiz webhook sırrı");
    }
    const govde = GuncellemeSemasi.safeParse(await c.req.json().catch(() => undefined));
    if (!govde.success) throw new AppError(422, "gecersiz-guncelleme", "Geçersiz güncelleme");
    const mesaj = govde.data.message;
    if (mesaj?.text === undefined) return c.json({ durum: "yoksayildi" });

    const sonuc = await telegramGuncellemesi(
      depsFor(c),
      { sohbetId: String(mesaj.chat.id), metin: mesaj.text },
      env.TELEGRAM_CHAT_ID,
    );
    return c.json({ durum: sonuc.ok ? sonuc.value : "hata" });
  });

  return router;
}
