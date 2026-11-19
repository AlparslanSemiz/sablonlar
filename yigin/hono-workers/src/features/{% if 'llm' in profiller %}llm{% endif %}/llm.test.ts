import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../index";
import type { Tavan } from "./core";
import { createD1Butce } from "./d1-butce";
import { createHttpSaglayici } from "./saglayici-http";

// Kenar testi: gerçek (yerel) D1 + gerçek Hono uygulaması. Ağ YOK: sağlayıcıya giden fetch sahtedir.
const ANAHTAR = "sk-test-gizli-anahtar";
const TABAN = "https://llm.example.invalid/v1";
const GUN = "2026-03-01";
const TAVAN: Tavan = { gunlukIstek: 3, gunlukToken: 1000, maksCiktiToken: 100 };
const MODEL_YANITI = JSON.stringify({ ozet: "Kısa özet.", etiketler: ["kargo"] });

const llmEnv = (ek: Record<string, unknown> = {}) => ({
  ...env,
  LLM_API_KEY: ANAHTAR,
  LLM_BASE_URL: TABAN,
  LLM_MODEL: "test-modeli",
  LLM_GUNLUK_ISTEK: "2",
  LLM_GUNLUK_TOKEN: "100000",
  LLM_MAKS_CIKTI_TOKEN: "100",
  ...ek,
});

function sahteSaglayiciAgi(metin = MODEL_YANITI, durum = 200) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: metin } }],
          usage: { prompt_tokens: 40, completion_tokens: 10 },
        }),
        { status: durum },
      ),
  );
}

const post = (govde: unknown, e = llmEnv()) =>
  app.request(
    "/v1/llm/ozet",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(govde),
    },
    e,
  );
const kullanim = async (gun: string) =>
  env.DB.prepare("SELECT istek, token FROM llm_kullanim WHERE gun = ?1")
    .bind(gun)
    .first<{ istek: number; token: number }>();

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM llm_kullanim").run();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("d1-butce", () => {
  const butce = () => createD1Butce(env.DB);

  it("rezerve: istek ve token atomik artar; tavan aşılacaksa hiçbir şey ayrılmaz", async () => {
    expect(await butce().rezerve(GUN, 400, TAVAN)).toBe(true);
    expect(await butce().rezerve(GUN, 400, TAVAN)).toBe(true);
    expect(await butce().rezerve(GUN, 400, TAVAN)).toBe(false); // token: 800 + 400 > 1000
    expect(await kullanim(GUN)).toEqual({ istek: 2, token: 800 });
    expect(await butce().rezerve(GUN, 100, TAVAN)).toBe(true); // 900 <= 1000
    expect(await butce().rezerve(GUN, 1, TAVAN)).toBe(false); // istek: 3 doldu
    expect(await kullanim(GUN)).toEqual({ istek: 3, token: 900 });
  });

  it("rezerve: eşzamanlı çağrılar tavanı birlikte aşamaz", async () => {
    const sonuclar = await Promise.all(
      Array.from({ length: 8 }, () => butce().rezerve(GUN, 10, TAVAN)),
    );
    expect(sonuclar.filter(Boolean)).toHaveLength(TAVAN.gunlukIstek);
    expect((await kullanim(GUN))?.istek).toBe(TAVAN.gunlukIstek);
  });

  it("duzelt: fark eklenir ya da iade edilir; sıfırın altına inmez; oku: kayıt yoksa sıfır", async () => {
    expect(await butce().oku(GUN)).toEqual({ istek: 0, token: 0 });
    await butce().rezerve(GUN, 300, TAVAN);
    await butce().duzelt(GUN, -100);
    expect(await butce().oku(GUN)).toEqual({ istek: 1, token: 200 });
    await butce().duzelt(GUN, -5000);
    expect(await butce().oku(GUN)).toEqual({ istek: 1, token: 0 });
  });
});

describe("saglayici-http", () => {
  const ayar = (fetchFn: (g: string, i: RequestInit) => Promise<Response>) => ({
    baseUrl: `${TABAN}/`,
    apiKey: ANAHTAR,
    model: "m",
    fetchFn,
    zamanAsimiMs: 1000,
  });
  const istek = { sistem: "S", kullanici: "K", maksCiktiToken: 50 };

  it("OpenAI uyumlu istek kurar: adres, Authorization, model, max_tokens, mesajlar", async () => {
    const ag = sahteSaglayiciAgi();
    const sonuc = await createHttpSaglayici(ayar((g, i) => fetch(g, i))).tamamla(istek);
    expect(sonuc).toEqual({
      ok: true,
      value: { metin: MODEL_YANITI, girdiToken: 40, ciktiToken: 10 },
    });
    const [adres, init] = ag.mock.calls[0] ?? [];
    expect(String(adres)).toBe(`${TABAN}/chat/completions`);
    expect(((init?.headers ?? {}) as Record<string, string>).authorization).toBe(
      `Bearer ${ANAHTAR}`,
    );
    const govde = JSON.parse(String(init?.body)) as {
      model: string;
      max_tokens: number;
      messages: { role: string }[];
    };
    expect(govde).toMatchObject({ model: "m", max_tokens: 50 });
    expect(govde.messages.map((m) => m.role)).toEqual(["system", "user"]);
  });

  it("hata eşlemesi: 5xx saglayici_hatasi, bozuk gövde gecersiz_yanit, ağ hatası saglayici_hatasi, zaman aşımı zaman_asimi", async () => {
    const tamamla = (f: () => Promise<Response>) => createHttpSaglayici(ayar(f)).tamamla(istek);
    expect(await tamamla(async () => new Response("x", { status: 503 }))).toEqual({
      ok: false,
      error: "saglayici_hatasi",
    });
    expect(await tamamla(async () => new Response('{"choices": []}'))).toEqual({
      ok: false,
      error: "gecersiz_yanit",
    });
    expect(await tamamla(async () => new Response("json degil"))).toEqual({
      ok: false,
      error: "gecersiz_yanit",
    });
    expect(await tamamla(async () => Promise.reject(new Error("ag")))).toEqual({
      ok: false,
      error: "saglayici_hatasi",
    });
    const asim = Object.assign(new Error("t"), { name: "TimeoutError" });
    expect(await tamamla(async () => Promise.reject(asim))).toEqual({
      ok: false,
      error: "zaman_asimi",
    });
  });
});

describe("POST /v1/llm/ozet", () => {
  it("200: şemayla doğrulanmış özet döner; bütçe D1'e yazılır; anahtar yanıtta yok", async () => {
    const ag = sahteSaglayiciAgi();
    const res = await post({ metin: "Kargom geç geldi." });
    expect(res.status).toBe(200);
    const metin = await res.text();
    expect(JSON.parse(metin)).toEqual({ ozet: "Kısa özet.", etiketler: ["kargo"] });
    expect(metin).not.toContain(ANAHTAR);
    expect(ag).toHaveBeenCalledTimes(1);
    expect((await kullanim(new Date().toISOString().slice(0, 10)))?.istek).toBe(1);
  });

  it("günlük istek tavanı aşılınca 429 ve sağlayıcıya gidilmez (sert bütçe kesici)", async () => {
    const ag = sahteSaglayiciAgi();
    expect((await post({ metin: "bir" })).status).toBe(200);
    expect((await post({ metin: "iki" })).status).toBe(200);
    const res = await post({ metin: "üç" });
    expect(res.status).toBe(429);
    expect(res.headers.get("content-type")).toContain("application/problem+json");
    expect(await res.json()).toMatchObject({ title: "Günlük istek tavanı doldu" });
    expect(ag).toHaveBeenCalledTimes(2);
  });

  it("token tavanı: çıktı tavanı + girdi tahmini sığmıyorsa 429 ve sağlayıcıya gidilmez", async () => {
    const ag = sahteSaglayiciAgi();
    const res = await post({ metin: "metin" }, llmEnv({ LLM_GUNLUK_TOKEN: "50" }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ title: "Günlük token tavanı doldu" });
    expect(ag).not.toHaveBeenCalled();
  });

  it("model şemaya uymayan çıktı verirse 502 (ham çıktı sızmaz)", async () => {
    sahteSaglayiciAgi("özür dilerim, JSON veremem");
    const res = await post({ metin: "metin" });
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain("özür dilerim");
  });

  it("sağlayıcı 500 dönerse 502; token iade edilir", async () => {
    sahteSaglayiciAgi(MODEL_YANITI, 500);
    const res = await post({ metin: "metin" });
    expect(res.status).toBe(502);
    expect((await kullanim(new Date().toISOString().slice(0, 10)))?.token).toBe(0);
  });

  it("geçersiz gövde 422; anahtar yoksa 503 ve ağ çağrısı yok", async () => {
    const ag = sahteSaglayiciAgi();
    expect((await post({ metin: "" })).status).toBe(422);
    expect((await post({})).status).toBe(422);
    expect((await post(["x"])).status).toBe(422);
    const res = await post({ metin: "metin" }, llmEnv({ LLM_API_KEY: "" }));
    expect(res.status).toBe(503);
    expect(ag).not.toHaveBeenCalled();
  });

  it("gövde JSON değilse 422", async () => {
    const res = await app.request("/v1/llm/ozet", { method: "POST", body: "json degil" }, llmEnv());
    expect(res.status).toBe(422);
  });
});
