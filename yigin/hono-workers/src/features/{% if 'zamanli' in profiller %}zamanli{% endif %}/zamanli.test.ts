import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../index";
import {
  createCokluBildirici,
  createDiscordKanali,
  createTelegramKanali,
  kanallariKur,
} from "./bildirim";
import { ISLER, isAnahtari, PARTI_BOYUTU, takilmaSiniri } from "./core";
import { createD1ZamanliStore } from "./d1-store";

// Kenar testi: gerçek (yerel) D1 + gerçek Hono uygulaması. Ağ YOK: dışarı giden her fetch sahtedir.
const CRON = ISLER[0]?.cron ?? "";
const AN = Date.parse("2026-03-01T06:00:00.000Z");
const SIR = "webhook-sirri-1234567890";
const TELEGRAM_ADRESI = "https://api.telegram.org/bot";
const DISCORD_ADRESI = "https://discord.example.invalid/api/webhooks/1/abc";

const tamEnv = (ek: Record<string, unknown> = {}) => ({
  ...env,
  TELEGRAM_BOT_TOKEN: "bot-belirteci",
  TELEGRAM_CHAT_ID: "42",
  TELEGRAM_WEBHOOK_SECRET: SIR,
  DISCORD_WEBHOOK_URL: DISCORD_ADRESI,
  ...ek,
});

const tetik = (cron = CRON, scheduledTime = AN) => ({ cron, scheduledTime, noRetry() {} });
const calistir = (e: Record<string, unknown> = tamEnv(), cron = CRON, an = AN) =>
  app.scheduled(tetik(cron, an) as unknown as ScheduledController, e as never);

function sahteAg(durum = 200) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response(durum === 204 ? null : "{}", { status: durum }));
}
const adresler = (casus: ReturnType<typeof sahteAg>) => casus.mock.calls.map((c) => String(c[0]));
const durumu = async (anahtar: string) =>
  (
    await env.DB.prepare("SELECT durum FROM zamanli_isler WHERE anahtar = ?1")
      .bind(anahtar)
      .first<{ durum: string }>()
  )?.durum;

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM zamanli_isler").run();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("scheduled işleyicisi", () => {
  it("cron tetiklenince Telegram ve Discord'a birer kez gönderir, kaydı tamam yapar", async () => {
    const ag = sahteAg();
    await calistir();
    const url = adresler(ag);
    expect(url).toHaveLength(2);
    expect(url.some((u) => u.startsWith(`${TELEGRAM_ADRESI}bot-belirteci/sendMessage`))).toBe(true);
    expect(url).toContain(DISCORD_ADRESI);
    expect(await durumu(isAnahtari(CRON, AN))).toBe("tamam");
  });

  it("aynı tetik yeniden teslim edilirse bildirim tekrar gönderilmez (idempotency)", async () => {
    const ag = sahteAg();
    await calistir();
    await calistir();
    expect(ag).toHaveBeenCalledTimes(2);
    const satir = await env.DB.prepare("SELECT COUNT(*) AS n FROM zamanli_isler").first<{
      n: number;
    }>();
    expect(satir?.n).toBe(1);
  });

  it("bilinmeyen cron hata fırlatır, kayıt ve ağ çağrısı olmaz", async () => {
    const ag = sahteAg();
    await expect(calistir(tamEnv(), "9 9 * * *")).rejects.toThrow("bilinmeyen_cron");
    expect(ag).not.toHaveBeenCalled();
  });

  it("hiç kanal yapılandırılmamışsa hata fırlatır ve kayıt hata olur; sonra düzelince aynı tetik işlenir", async () => {
    const ag = sahteAg();
    const bos = { ...env };
    await expect(calistir(bos)).rejects.toThrow("kanal_yok");
    expect(await durumu(isAnahtari(CRON, AN))).toBe("hata");
    await calistir();
    expect(ag).toHaveBeenCalledTimes(2);
    expect(await durumu(isAnahtari(CRON, AN))).toBe("tamam");
  });

  it("tüm kanallar 500 dönerse hata fırlatır; kayıt hata kalır ve yeniden denenir", async () => {
    sahteAg(500);
    await expect(calistir()).rejects.toThrow("gonderilemedi");
    expect(await durumu(isAnahtari(CRON, AN))).toBe("hata");
    vi.restoreAllMocks();
    const ag = sahteAg();
    await calistir();
    expect(ag).toHaveBeenCalledTimes(2);
  });

  it("geçersiz env (kısa webhook sırrı) açılışta patlar", async () => {
    sahteAg();
    await expect(calistir(tamEnv({ TELEGRAM_WEBHOOK_SECRET: "kisa" }))).rejects.toThrow(
      "Geçersiz ortam",
    );
  });
});

describe("d1-store", () => {
  const talep = (anahtar: string, basladi: string, takilma: string) => ({
    anahtar,
    cron: CRON,
    zamanlandi: basladi,
    basladi,
    takilmaSiniri: takilma,
  });
  const T0 = new Date("2026-03-01T06:00:00.000Z");
  const store = () => createD1ZamanliStore(env.DB);

  it("talepEt: ilk talep alır, ikincisi (çalışıyor) almaz; hata durumu yeniden alınır; tamam hiç alınmaz", async () => {
    const t = talep("a", T0.toISOString(), takilmaSiniri(T0));
    expect(await store().talepEt(t)).toBe(true);
    expect(await store().talepEt(t)).toBe(false);
    await store().isaretle("a", "hata", T0.toISOString());
    expect(await store().talepEt(t)).toBe(true);
    await store().isaretle("a", "tamam", T0.toISOString());
    expect(await store().talepEt(t)).toBe(false);
  });

  it("talepEt: takılmış (eski) çalışıyor kaydı yeniden alınır", async () => {
    await store().talepEt(talep("b", T0.toISOString(), takilmaSiniri(T0)));
    const sonra = new Date(T0.getTime() + 20 * 60_000);
    expect(await store().talepEt(talep("b", sonra.toISOString(), takilmaSiniri(sonra)))).toBe(true);
  });

  it("sonCalisma: en son başlayan kaydı verir; kayıt yoksa undefined", async () => {
    expect(await store().sonCalisma()).toBeUndefined();
    await store().talepEt(talep("c1", "2026-03-01T06:00:00.000Z", "2026-03-01T05:45:00.000Z"));
    await store().talepEt(talep("c2", "2026-03-02T06:00:00.000Z", "2026-03-02T05:45:00.000Z"));
    expect(await store().sonCalisma()).toMatchObject({
      zamanlandi: "2026-03-02T06:00:00.000Z",
      durum: "calisiyor",
    });
  });

  it("temizle: yalnız sınırdan eski kayıtları, en çok limit kadar siler", async () => {
    for (let i = 0; i < 5; i++) {
      const an = `2026-01-0${i + 1}T06:00:00.000Z`;
      await store().talepEt(talep(`eski-${i}`, an, an));
    }
    await store().talepEt(talep("yeni", "2026-03-01T06:00:00.000Z", "2026-03-01T05:45:00.000Z"));
    expect(await store().temizle("2026-02-01T00:00:00.000Z", 3)).toBe(3);
    expect(await store().temizle("2026-02-01T00:00:00.000Z", PARTI_BOYUTU)).toBe(2);
    expect(await durumu("yeni")).toBe("calisiyor");
  });
});

describe("bildirim adaptörleri", () => {
  it("Telegram: sendMessage'a chat_id ve metinle POST eder; uzun metni keser", async () => {
    const ag = sahteAg();
    const kanal = createTelegramKanali({
      belirtec: "T",
      sohbetId: "9",
      fetchFn: (g, i) => fetch(g, i),
    });
    expect(await kanal.gonder("x".repeat(5000))).toBe(true);
    const [adres, init] = ag.mock.calls[0] ?? [];
    expect(String(adres)).toBe(`${TELEGRAM_ADRESI}T/sendMessage`);
    const govde = JSON.parse(String(init?.body)) as { chat_id: string; text: string };
    expect(govde.chat_id).toBe("9");
    expect(govde.text).toHaveLength(4096);
  });

  it("Discord: content alanıyla POST eder, 2000 karakterde keser", async () => {
    const ag = sahteAg(204);
    const kanal = createDiscordKanali(DISCORD_ADRESI, (g, i) => fetch(g, i));
    expect(await kanal.gonder("y".repeat(2500))).toBe(true);
    const govde = JSON.parse(String(ag.mock.calls[0]?.[1]?.body)) as { content: string };
    expect(govde.content).toHaveLength(2000);
  });

  it("ağ hatası ve 5xx false döner (istisna sızmaz)", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("ag yok"));
    const kanal = createDiscordKanali(DISCORD_ADRESI, (g, i) => fetch(g, i));
    expect(await kanal.gonder("m")).toBe(false);
  });

  it("kanallariKur: yalnız tam yapılandırılmış kanallar kurulur; çoklu bildirici en az bir başarıyı kabul eder", async () => {
    const f = async () => new Response("{}");
    expect(kanallariKur({ telegramBelirteci: "t" }, f)).toHaveLength(0);
    expect(
      kanallariKur(
        { telegramBelirteci: "t", telegramSohbet: "1", discordUrl: DISCORD_ADRESI },
        f,
      ).map((k) => k.ad),
    ).toEqual(["telegram", "discord"]);
    const yarisi = createCokluBildirici([
      { ad: "a", gonder: async () => false },
      { ad: "b", gonder: async () => true },
    ]);
    expect((await yarisi.gonder("m")).ok).toBe(true);
    const hicbiri = createCokluBildirici([{ ad: "a", gonder: async () => false }]);
    expect(await hicbiri.gonder("m")).toEqual({ ok: false, error: "gonderilemedi" });
  });
});

describe("POST /v1/zamanli/telegram", () => {
  const post = (
    govde: unknown,
    baslik: Record<string, string> = { "x-telegram-bot-api-secret-token": SIR },
    e: Record<string, unknown> = tamEnv(),
  ) =>
    app.request(
      "/v1/zamanli/telegram",
      {
        method: "POST",
        headers: { "content-type": "application/json", ...baslik },
        body: JSON.stringify(govde),
      },
      e,
    );
  const guncelleme = (metin: string, sohbet: number | string = 42) => ({
    update_id: 1,
    message: { text: metin, chat: { id: sohbet } },
  });

  it("doğru sır + izinli sohbet + /durum: yanıt gönderir", async () => {
    const ag = sahteAg();
    const res = await post(guncelleme("/durum"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ durum: "yanitlandi" });
    expect(ag).toHaveBeenCalled();
  });

  it("sır başlığı yok ya da yanlış: 401 problem+json, ağ çağrısı yok", async () => {
    const ag = sahteAg();
    for (const baslik of [{}, { "x-telegram-bot-api-secret-token": "yanlis-sir-yanlis-sir" }]) {
      const res = await post(guncelleme("/durum"), baslik);
      expect(res.status).toBe(401);
      expect(res.headers.get("content-type")).toContain("application/problem+json");
    }
    expect(ag).not.toHaveBeenCalled();
  });

  it("sır yapılandırılmamışsa uç kapalıdır (404)", async () => {
    const res = await post(guncelleme("/durum"), {}, { ...env });
    expect(res.status).toBe(404);
  });

  it("başka sohbetten gelen komut yok sayılır; metinsiz güncelleme yok sayılır", async () => {
    const ag = sahteAg();
    expect(await (await post(guncelleme("/durum", 7))).json()).toEqual({ durum: "yoksayildi" });
    expect(await (await post({ update_id: 2 })).json()).toEqual({ durum: "yoksayildi" });
    expect(ag).not.toHaveBeenCalled();
  });

  it("bozuk gövde 422", async () => {
    const res = await post({ message: { chat: {} } });
    expect(res.status).toBe(422);
  });
});
