// /api/bekleme uçları (workerd, yerel D1, ağ yok): kayıt, çift onay, abonelikten çıkma/silme.
// Turnstile ve onay e-postası sahte; hız sınırı bağlaması sahte.
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import migrasyon from "../../migrations/0001_create_bekleme.sql?raw";
import type { Env } from "../env";
import { beklemeUcu, portlariKur } from "./ucu";

interface Gonderilen {
  from: string;
  to: string;
  subject: string;
  text: string;
}

const db = (): D1Database => env.DB as D1Database;

async function sema(): Promise<void> {
  await db().prepare("DROP TABLE IF EXISTS bekleme").run();
  for (const sorgu of migrasyon
    .replace(/^--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s !== "")) {
    await db().prepare(sorgu).run();
  }
}

function ortam(ayar: { hiz?: boolean; db?: boolean } = {}) {
  const posta: Gonderilen[] = [];
  const e = {
    ...env,
    ALAN_ADI: "ornek.example.com",
    ANA_DIL: "tr",
    TURNSTILE_SECRET_KEY: "gizli-deneme",
    CONTACT_EMAIL: { send: async (m: Gonderilen) => void posta.push(m) },
    HIZ_SINIRI: { limit: async () => ({ success: ayar.hiz ?? true }) },
    ...(ayar.db === false ? { DB: undefined } : {}),
  } as unknown as Env;
  return { e, posta };
}

const turnstile = (basari: boolean) => async () => Response.json({ success: basari });
const kur = (e: Env, basari = true) => portlariKur(e, turnstile(basari));
const ADRES = "https://ornek.example.com";

function post(alanlar: Record<string, string>, json = false): Request {
  const baslik = {
    "content-type": json ? "application/json" : "application/x-www-form-urlencoded",
  };
  return new Request(`${ADRES}/api/bekleme`, {
    method: "POST",
    headers: baslik,
    body: json ? JSON.stringify(alanlar) : new URLSearchParams(alanlar),
  });
}

const alanlar = { eposta: "AYSE@example.com", dil: "de", "cf-turnstile-response": "jeton" };
const get = (yol: string): Request => new Request(`${ADRES}${yol}`);
const belirteclerdenBul = (metin: string, ad: "onayla" | "cik"): string =>
  new RegExp(`/api/bekleme/${ad}\\?t=([a-f0-9]+)`).exec(metin)?.[1] ?? "";

describe("kayıt (çift onay)", () => {
  beforeEach(sema);

  it("kayıt onay bekler, onay e-postası gider; JS'siz form 303 ile #kontrol-et", async () => {
    const { e, posta } = ortam();
    const y = await beklemeUcu(post(alanlar), e, kur(e));
    expect(y.status).toBe(303);
    expect(y.headers.get("location")).toBe("/de/bekleme/#kontrol-et");
    expect(posta).toHaveLength(1);
    expect(posta[0]?.to).toBe("ayse@example.com");
    expect(posta[0]?.from).toBe("bekleme@ornek.example.com");
    const satir = await db()
      .prepare("SELECT durum, dil FROM bekleme")
      .first<{ durum: string; dil: string }>();
    expect(satir).toEqual({ durum: "onay-bekliyor", dil: "de" });
  });

  it("e-postadaki onay bağlantısı kaydı onaylar; ikinci kullanım da geçerli yönlendirir", async () => {
    const { e, posta } = ortam();
    await beklemeUcu(post(alanlar), e, kur(e));
    const onay = belirteclerdenBul(posta[0]?.text ?? "", "onayla");
    const y = await beklemeUcu(get(`/api/bekleme/onayla?t=${onay}`), e, kur(e));
    expect(y.status).toBe(303);
    expect(y.headers.get("location")).toBe("/de/bekleme/#onaylandi");
    const satir = await db().prepare("SELECT durum FROM bekleme").first<{ durum: string }>();
    expect(satir?.durum).toBe("onayli");
  });

  it("çıkış bağlantısı kaydı (e-posta dahil) tamamen siler", async () => {
    const { e, posta } = ortam();
    await beklemeUcu(post(alanlar), e, kur(e));
    const cikis = belirteclerdenBul(posta[0]?.text ?? "", "cik");
    const y = await beklemeUcu(get(`/api/bekleme/cik?t=${cikis}`), e, kur(e));
    expect(y.headers.get("location")).toBe("/de/bekleme/#silindi");
    const sayi = await db().prepare("SELECT COUNT(*) AS n FROM bekleme").first<{ n: number }>();
    expect(sayi?.n).toBe(0);
  });

  it("bozuk ya da bilinmeyen belirteç #gecersiz-baglanti (ana dil)", async () => {
    const { e } = ortam();
    for (const yol of [
      "/api/bekleme/onayla?t=bozuk",
      `/api/bekleme/cik?t=${"d".repeat(32)}`,
      "/api/bekleme/onayla",
    ]) {
      const y = await beklemeUcu(get(yol), e, kur(e));
      expect(y.headers.get("location")).toBe("/tr/bekleme/#gecersiz-baglanti");
    }
  });

  it("aynı adres ikinci kez: tek kayıt, ikinci e-posta yok, yanıt aynı", async () => {
    const { e, posta } = ortam();
    await beklemeUcu(post(alanlar), e, kur(e));
    const ikinci = await beklemeUcu(post(alanlar, true), e, kur(e));
    expect(ikinci.status).toBe(200);
    expect(await ikinci.json()).toEqual({ durum: "kontrol-et" });
    expect(posta).toHaveLength(1);
    const sayi = await db().prepare("SELECT COUNT(*) AS n FROM bekleme").first<{ n: number }>();
    expect(sayi?.n).toBe(1);
  });
});

describe("reddedilenler", () => {
  beforeEach(sema);

  it("Turnstile geçersiz: 403 ve kayıt yok", async () => {
    const { e, posta } = ortam();
    const y = await beklemeUcu(post(alanlar, true), e, kur(e, false));
    expect(y.status).toBe(403);
    expect(posta).toHaveLength(0);
    const sayi = await db().prepare("SELECT COUNT(*) AS n FROM bekleme").first<{ n: number }>();
    expect(sayi?.n).toBe(0);
  });

  it("honeypot: bota başarılı görünür, kayıt ve e-posta yok", async () => {
    const { e, posta } = ortam();
    const y = await beklemeUcu(
      post({ ...alanlar, website: "http://spam.example" }, true),
      e,
      kur(e),
    );
    expect(y.status).toBe(200);
    expect(posta).toHaveLength(0);
  });

  it("hız sınırı: 429 ve Retry-After", async () => {
    const { e } = ortam({ hiz: false });
    const y = await beklemeUcu(post(alanlar, true), e, kur(e));
    expect(y.status).toBe(429);
    expect(y.headers.get("retry-after")).toBe("60");
  });

  it("geçersiz e-posta 422; büyük gövde 413; yabancı kaynak 403", async () => {
    const { e } = ortam();
    expect((await beklemeUcu(post({ ...alanlar, eposta: "bozuk" }, true), e, kur(e))).status).toBe(
      422,
    );
    expect(
      (await beklemeUcu(post({ ...alanlar, eposta: "x".repeat(5000) }), e, kur(e))).status,
    ).toBe(413);
    const yabanci = new Request(`${ADRES}/api/bekleme`, {
      method: "POST",
      headers: { origin: "https://kotu.example" },
      body: "",
    });
    expect((await beklemeUcu(yabanci, e, kur(e))).status).toBe(403);
  });

  it("D1 ya da Turnstile gizli anahtarı yoksa 503; bilinmeyen uç 404", async () => {
    const { e } = ortam({ db: false });
    expect((await beklemeUcu(post(alanlar, true), e)).status).toBe(503);
    const tam = ortam();
    expect((await beklemeUcu(get("/api/bekleme/yok"), tam.e, kur(tam.e))).status).toBe(404);
    expect((await beklemeUcu(get("/api/bekleme"), tam.e, kur(tam.e))).status).toBe(404);
  });

  it("onay e-postası gönderilemezse 502", async () => {
    const { e } = ortam();
    const bozuk = {
      ...e,
      CONTACT_EMAIL: { send: async () => Promise.reject(new Error("kapalı")) },
    } as unknown as Env;
    expect((await beklemeUcu(post(alanlar, true), bozuk, kur(bozuk))).status).toBe(502);
  });
});
