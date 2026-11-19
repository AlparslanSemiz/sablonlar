// /api/bekleme uçları (HTTP kenarı): POST kayıt, GET onayla, GET cik (abonelikten çıkma ve silme).
// JSON ya da JS'siz form için 303 (`/<dil>/bekleme/#<durum>`; :target CSS iletiyi gösterir).
import type { EpostaBaglamasi } from "../cloudflare-email";
import { type Dil, dilSec } from "../core/iletisim";
import { jsonYanit, yonlendir } from "../core/yanit";
import type { Env } from "../env";
import { type FetchIslevi, hizSiniri, turnstileDogrulayici } from "../iletisim/adaptorler";
import {
  ayristirBekleme,
  type BeklemePortlari,
  cik,
  type KayitDurumu,
  kaydol,
  type OnayGondericisi,
  onayla,
  onayMetni,
} from "./core";
import { d1Depo } from "./d1-depo";

const DURUM_KODU: Record<KayitDurumu, number> = {
  "kontrol-et": 200,
  "dogrulama-hatasi": 403,
  gecersiz: 422,
  "cok-fazla": 429,
  hata: 502,
};
const EN_BUYUK_GOVDE = 4_000;

/** Onay e-postası adaptörü: send_email bağlaması (Email Sending; gönderen alan adı etkin olmalı). */
function onayGondericisi(baglama: EpostaBaglamasi, alanAdi: string): OnayGondericisi {
  return {
    async gonder(mesaj) {
      const { konu, metin } = onayMetni(mesaj);
      await baglama.send({
        from: `bekleme@${alanAdi}`,
        to: mesaj.eposta,
        subject: konu,
        text: metin,
      });
    },
  };
}

/** Env'den gerçek portlar; D1 ya da Turnstile gizli anahtarı yoksa undefined (503). */
export function portlariKur(env: Env, fetchIslevi?: FetchIslevi): BeklemePortlari | undefined {
  if (env.DB === undefined || !env.TURNSTILE_SECRET_KEY) return undefined;
  return {
    depo: d1Depo(env.DB),
    onay: onayGondericisi(env.CONTACT_EMAIL, env.ALAN_ADI),
    turnstile: turnstileDogrulayici(env.TURNSTILE_SECRET_KEY, fetchIslevi),
    hizSiniri: hizSiniri(env.HIZ_SINIRI),
    belirtec: () => crypto.randomUUID().replaceAll("-", ""),
    simdi: () => Date.now(),
  };
}

const jsonMu = (istek: Request): boolean =>
  (istek.headers.get("content-type") ?? "").includes("application/json");

async function hamAlanlar(istek: Request): Promise<Record<string, unknown> | undefined> {
  const bayt = await istek.arrayBuffer();
  if (bayt.byteLength > EN_BUYUK_GOVDE) return undefined;
  const metin = new TextDecoder().decode(bayt);
  if (!jsonMu(istek)) return Object.fromEntries(new URLSearchParams(metin));
  try {
    const veri: unknown = JSON.parse(metin);
    return typeof veri === "object" && veri !== null ? (veri as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function kayitYaniti(istek: Request, dil: Dil, durum: KayitDurumu): Response {
  if (!jsonMu(istek)) return yonlendir(`/${dil}/bekleme/#${durum}`);
  return jsonYanit(
    DURUM_KODU[durum],
    { durum },
    durum === "cok-fazla" ? { "retry-after": "60" } : {},
  );
}

async function kayitUcu(istek: Request, env: Env, p: BeklemePortlari): Promise<Response> {
  if ((istek.headers.get("origin") ?? new URL(istek.url).origin) !== new URL(istek.url).origin) {
    return jsonYanit(403, { hata: "kaynak" });
  }
  const ham = await hamAlanlar(istek);
  if (ham === undefined) return jsonYanit(413, { hata: "govde-cok-buyuk" });
  const ayrisma = ayristirBekleme(ham, dilSec(env.ANA_DIL, "en"));
  if (ayrisma.tur === "honeypot") return kayitYaniti(istek, ayrisma.dil, "kontrol-et");
  if (ayrisma.tur === "gecersiz") return kayitYaniti(istek, ayrisma.dil, "gecersiz");
  const ip = istek.headers.get("cf-connecting-ip") ?? undefined;
  const durum = await kaydol({ ...ayrisma, ip, kok: `https://${env.ALAN_ADI}` }, p);
  return kayitYaniti(istek, ayrisma.dil, durum);
}

async function baglantiUcu(
  istek: Request,
  env: Env,
  p: BeklemePortlari,
  ad: "onayla" | "cik",
): Promise<Response> {
  const belirtec = new URL(istek.url).searchParams.get("t");
  const sonuc = ad === "onayla" ? await onayla(belirtec, p.depo) : await cik(belirtec, p.depo);
  const dil = sonuc.dil ?? dilSec(env.ANA_DIL, "en");
  const parca =
    sonuc.durum === "tamam" ? (ad === "onayla" ? "onaylandi" : "silindi") : "gecersiz-baglanti";
  return yonlendir(`/${dil}/bekleme/#${parca}`);
}

/** /api/bekleme altındaki istekler. `portlar` testte sahte verilir. */
export async function beklemeUcu(
  istek: Request,
  env: Env,
  portlar?: BeklemePortlari,
): Promise<Response> {
  const yol = new URL(istek.url).pathname;
  const kurulu = portlar ?? portlariKur(env);
  if (!kurulu) return jsonYanit(503, { hata: "yapilandirilmamis" });
  if (yol === "/api/bekleme" && istek.method === "POST") return kayitUcu(istek, env, kurulu);
  if (istek.method === "GET" && yol === "/api/bekleme/onayla")
    return baglantiUcu(istek, env, kurulu, "onayla");
  if (istek.method === "GET" && yol === "/api/bekleme/cik")
    return baglantiUcu(istek, env, kurulu, "cik");
  return jsonYanit(404, { hata: "yok" });
}
