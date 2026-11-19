// Kenar testleri (workerd, ağ yok): POST /api/iletisim. Turnstile ve e-posta sahte; hız sınırı Workers
// Rate Limiting bağlamasının sahtesiyle denenir. JS'siz form gönderimi 303 ile döner.
import { describe, expect, it } from "vitest";
import type { IletisimPortlari } from "../core/iletisim";
import type { Env } from "../env";
import { hizSiniri, postaci, turnstileDogrulayici } from "./adaptorler";
import { iletisimUcu, portlariKur } from "./ucu";

interface Gonderilen {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
}

type EnvKismi = { [K in keyof Env]?: Env[K] | undefined };

function ortam(ek: EnvKismi = {}, ayar: { hiz?: boolean } = {}) {
  const posta: Gonderilen[] = [];
  const env = {
    ALAN_ADI: "ornek.example.com",
    ANA_DIL: "tr",
    CONTACT_TO: "alici-adresi-deneme",
    TURNSTILE_SECRET_KEY: "gizli-deneme",
    CONTACT_EMAIL: { send: async (m: Gonderilen) => void posta.push(m) },
    HIZ_SINIRI: { limit: async () => ({ success: ayar.hiz ?? true }) },
    ...ek,
  } as unknown as Env;
  return { env, posta };
}

const turnstileFetch = (basari: boolean) => async () => Response.json({ success: basari });
const formAlanlari = {
  ad: "Ayşe",
  eposta: "ayse@example.com",
  mesaj: "Merhaba, bir sorum var.",
  "cf-turnstile-response": "jeton",
  dil: "en",
};

function form(alanlar: Record<string, string>, baslik: Record<string, string> = {}): Request {
  return new Request("https://ornek.example.com/api/iletisim", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", ...baslik },
    body: new URLSearchParams(alanlar),
  });
}

function json(alanlar: unknown): Request {
  return new Request("https://ornek.example.com/api/iletisim", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.7" },
    body: JSON.stringify(alanlar),
  });
}

const kur = (env: Env, basari = true) => portlariKur(env, turnstileFetch(basari));

describe("geçerli gönderim", () => {
  it("sahte send_email ile gider: alıcı CONTACT_TO, yanıt adresi form e-postası; JSON 200", async () => {
    const { env, posta } = ortam();
    const y = await iletisimUcu(json(formAlanlari), env, kur(env));
    expect(y.status).toBe(200);
    expect(await y.json()).toEqual({ durum: "gonderildi" });
    expect(posta).toHaveLength(1);
    expect(posta[0]?.to).toBe("alici-adresi-deneme");
    expect(posta[0]?.from).toBe("iletisim-formu@ornek.example.com");
    expect(posta[0]?.replyTo).toBe("ayse@example.com");
    expect(posta[0]?.text).toContain("Merhaba, bir sorum var.");
  });

  it("JS'siz form: 303 ile /<dil>/iletisim/#gonderildi adresine döner", async () => {
    const { env } = ortam();
    const y = await iletisimUcu(form(formAlanlari), env, kur(env));
    expect(y.status).toBe(303);
    expect(y.headers.get("location")).toBe("/en/iletisim/#gonderildi");
  });

  it("bilinmeyen dil ana dile (ANA_DIL) düşer", async () => {
    const { env } = ortam();
    const y = await iletisimUcu(form({ ...formAlanlari, dil: "fr" }), env, kur(env));
    expect(y.headers.get("location")).toBe("/tr/iletisim/#gonderildi");
  });
});

describe("reddedilenler", () => {
  it("Turnstile geçersiz: 403, e-posta yok; formda #dogrulama-hatasi", async () => {
    const { env, posta } = ortam();
    const y = await iletisimUcu(json(formAlanlari), env, kur(env, false));
    expect(y.status).toBe(403);
    expect(posta).toHaveLength(0);
    const f = await iletisimUcu(form(formAlanlari), env, kur(env, false));
    expect(f.headers.get("location")).toBe("/en/iletisim/#dogrulama-hatasi");
  });

  it("honeypot dolu: bota başarılı görünür ama e-posta gönderilmez", async () => {
    const { env, posta } = ortam();
    const y = await iletisimUcu(
      json({ ...formAlanlari, website: "https://spam.example" }),
      env,
      kur(env),
    );
    expect(y.status).toBe(200);
    expect(await y.json()).toEqual({ durum: "gonderildi" });
    expect(posta).toHaveLength(0);
  });

  it("hız sınırı aşımı (Workers Rate Limiting bağlaması): 429 ve Retry-After; e-posta yok", async () => {
    const { env, posta } = ortam({}, { hiz: false });
    const y = await iletisimUcu(json(formAlanlari), env, kur(env));
    expect(y.status).toBe(429);
    expect(y.headers.get("retry-after")).toBe("60");
    expect(await y.json()).toEqual({ durum: "cok-fazla" });
    expect(posta).toHaveLength(0);
  });

  it("CONTACT_TO yoksa 503 (yapılandırılmamış); hiçbir şey gönderilmez", async () => {
    const { env, posta } = ortam({ CONTACT_TO: undefined });
    const y = await iletisimUcu(json(formAlanlari), env);
    expect(y.status).toBe(503);
    expect(await y.json()).toEqual({ hata: "yapilandirilmamis" });
    expect(posta).toHaveLength(0);
  });

  it("Turnstile gizli anahtarı yoksa da 503", async () => {
    const { env } = ortam({ TURNSTILE_SECRET_KEY: undefined });
    expect((await iletisimUcu(json(formAlanlari), env)).status).toBe(503);
  });

  it("geçersiz alanlar: 422 ve alan adları", async () => {
    const { env } = ortam();
    const y = await iletisimUcu(json({ ...formAlanlari, mesaj: "kısa" }), env, kur(env));
    expect(y.status).toBe(422);
    expect(await y.json()).toEqual({ durum: "gecersiz", alanlar: ["mesaj"] });
  });

  it("e-posta gönderimi patlarsa 502", async () => {
    const { env } = ortam({
      CONTACT_EMAIL: {
        send: async () => Promise.reject(new Error("kapalı")),
      } as unknown as SendEmail,
    });
    expect((await iletisimUcu(json(formAlanlari), env, kur(env))).status).toBe(502);
  });

  it("GET 405 (Allow: POST); başka kaynaktan POST 403; çok büyük gövde 413; bozuk JSON 422", async () => {
    const { env } = ortam();
    const portlar = kur(env);
    const get = await iletisimUcu(
      new Request("https://ornek.example.com/api/iletisim"),
      env,
      portlar,
    );
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");
    const yabanci = await iletisimUcu(
      form(formAlanlari, { origin: "https://kotu.example" }),
      env,
      portlar,
    );
    expect(yabanci.status).toBe(403);
    const buyuk = await iletisimUcu(
      form({ ...formAlanlari, mesaj: "x".repeat(30_000) }),
      env,
      portlar,
    );
    expect(buyuk.status).toBe(413);
    const bozuk = new Request("https://ornek.example.com/api/iletisim", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{bozuk",
    });
    expect((await iletisimUcu(bozuk, env, portlar)).status).toBe(422);
  });

  it("aynı kaynaktan (Origin eşit) gönderim kabul edilir; IP hız anahtarına girer", async () => {
    const sorulan: string[] = [];
    const { env } = ortam({
      HIZ_SINIRI: {
        limit: async (s: { key: string }) => {
          sorulan.push(s.key);
          return { success: true };
        },
      } as unknown as RateLimit,
    });
    const y = await iletisimUcu(json(formAlanlari), env, kur(env));
    expect(y.status).toBe(200);
    expect(sorulan).toEqual(["iletisim:203.0.113.7"]);
    const ayni = await iletisimUcu(
      form(formAlanlari, { origin: "https://ornek.example.com" }),
      env,
      kur(env),
    );
    expect(ayni.status).toBe(303);
  });
});

describe("adaptörler", () => {
  it("Turnstile adaptörü siteverify'a secret, response ve remoteip gönderir", async () => {
    let govde = "";
    let adres = "";
    const dogrulayici = turnstileDogrulayici("S", async (g, s) => {
      adres = g;
      govde = String(s.body);
      return Response.json({ success: true });
    });
    expect(await dogrulayici.dogrula("J", "198.51.100.1")).toBe(true);
    expect(adres).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(govde).toContain("secret=S");
    expect(govde).toContain("response=J");
    expect(govde).toContain("remoteip=198.51.100.1");
  });

  it("Turnstile: success false false döner; HTTP hatası fırlatır; remoteip yoksa gönderilmez", async () => {
    expect(await turnstileDogrulayici("S", turnstileFetch(false)).dogrula("J", undefined)).toBe(
      false,
    );
    const bozuk = turnstileDogrulayici("S", async () => new Response("x", { status: 500 }));
    await expect(bozuk.dogrula("J", undefined)).rejects.toThrow(/siteverify 500/);
    let govde = "";
    const kaydedici = turnstileDogrulayici("S", async (_g, s) => {
      govde = String(s.body);
      return Response.json({ success: true });
    });
    await kaydedici.dogrula("J", undefined);
    expect(govde).not.toContain("remoteip");
  });

  it("postaci yanıt adresi yoksa replyTo yazmaz; hizSiniri bağlamanın sonucunu döndürür", async () => {
    const giden: Gonderilen[] = [];
    const baglama = { send: async (m: Gonderilen) => void giden.push(m) };
    await postaci({ baglama, kime: "k", alanAdi: "a.example.com" }).gonder({
      konu: "K",
      metin: "M",
      yanitAdresi: undefined,
    });
    expect(giden[0]).toEqual({
      from: "iletisim-formu@a.example.com",
      to: "k",
      subject: "K",
      text: "M",
    });
    const sinir = hizSiniri({ limit: async () => ({ success: false }) });
    expect(await sinir.izinVer("x")).toBe(false);
  });

  it("portlariKur yapılandırma eksikse undefined döner", () => {
    const { env } = ortam({ CONTACT_TO: "" });
    const portlar: IletisimPortlari | undefined = portlariKur(env);
    expect(portlar).toBeUndefined();
  });
});
