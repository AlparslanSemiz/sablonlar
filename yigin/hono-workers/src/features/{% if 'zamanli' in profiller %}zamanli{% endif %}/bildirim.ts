import { err, ok } from "../../shared/result";
import type { Bildirici } from "./core";

// Adaptör: dış dünyaya (Telegram, Discord) giden tek yer. Sırlar (bot belirteci, webhook adresi)
// yalnız istek kurulurken kullanılır; loglanmaz, hata mesajına konmaz.
export type FetchFn = (girdi: string, init: RequestInit) => Promise<Response>;

export type Kanal = { ad: string; gonder(mesaj: string): Promise<boolean> };

const ZAMAN_ASIMI_MS = 5000;
const TELEGRAM_EN_COK = 4096;
const DISCORD_EN_COK = 2000;

async function jsonGonder(fetchFn: FetchFn, url: string, govde: unknown): Promise<boolean> {
  try {
    const yanit = await fetchFn(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(govde),
      signal: AbortSignal.timeout(ZAMAN_ASIMI_MS),
    });
    return yanit.ok;
  } catch {
    return false;
  }
}

export type TelegramAyari = { belirtec: string; sohbetId: string; fetchFn: FetchFn };

/** Telegram Bot API `sendMessage`. */
export function createTelegramKanali(ayar: TelegramAyari): Kanal {
  const url = `https://api.telegram.org/bot${ayar.belirtec}/sendMessage`;
  return {
    ad: "telegram",
    gonder: (mesaj) =>
      jsonGonder(ayar.fetchFn, url, {
        chat_id: ayar.sohbetId,
        text: mesaj.slice(0, TELEGRAM_EN_COK),
      }),
  };
}

/** Discord gelen-webhook adresi (adres başlı başına sırdır). */
export function createDiscordKanali(webhookUrl: string, fetchFn: FetchFn): Kanal {
  return {
    ad: "discord",
    gonder: (mesaj) => jsonGonder(fetchFn, webhookUrl, { content: mesaj.slice(0, DISCORD_EN_COK) }),
  };
}

export type KanalAyari = {
  telegramBelirteci?: string | undefined;
  telegramSohbet?: string | undefined;
  discordUrl?: string | undefined;
};

/** Yapılandırılmış kanalları kurar; yapılandırılmayan kanal yoktur. */
export function kanallariKur(ayar: KanalAyari, fetchFn: FetchFn): Kanal[] {
  const kanallar: Kanal[] = [];
  if (ayar.telegramBelirteci !== undefined && ayar.telegramSohbet !== undefined) {
    kanallar.push(
      createTelegramKanali({
        belirtec: ayar.telegramBelirteci,
        sohbetId: ayar.telegramSohbet,
        fetchFn,
      }),
    );
  }
  if (ayar.discordUrl !== undefined) kanallar.push(createDiscordKanali(ayar.discordUrl, fetchFn));
  return kanallar;
}

/**
 * Bütün kanallara gönderir. En az biri başarılıysa başarı sayılır (bir kanalın çökmesi işi
 * yeniden denetmez, öbür kanala çift mesaj gitmez); hiç kanal yoksa `kanal_yok`.
 */
export function createCokluBildirici(kanallar: readonly Kanal[]): Bildirici {
  return {
    async gonder(mesaj) {
      if (kanallar.length === 0) return err("kanal_yok");
      const sonuclar = await Promise.all(kanallar.map((k) => k.gonder(mesaj)));
      return sonuclar.some(Boolean) ? ok(undefined) : err("gonderilemedi");
    },
  };
}
