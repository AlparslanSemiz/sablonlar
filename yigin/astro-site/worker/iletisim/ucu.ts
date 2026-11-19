// POST /api/iletisim: HTTP kenarı. İçeriği (form ya da JSON) ayrıştırır, çekirdeği (core/iletisim.ts)
// çağırır ve sonucu JSON ya da JS'siz formlar için 303 yönlendirmesi olarak döndürür.
import {
  ayristir,
  type Dil,
  type Durum,
  dilSec,
  type IletisimPortlari,
  iletisimIsle,
  type Sonuc,
} from "../core/iletisim";
import { jsonYanit, yonlendir } from "../core/yanit";
import type { Env } from "../env";
import { type FetchIslevi, hizSiniri, postaci, turnstileDogrulayici } from "./adaptorler";

const EN_BUYUK_GOVDE = 20_000;
const DURUM_KODU: Record<Durum, number> = {
  gonderildi: 200,
  "dogrulama-hatasi": 403,
  gecersiz: 422,
  "cok-fazla": 429,
  hata: 502,
};

/** Env'den gerçek portlar; yapılandırma eksikse undefined (503). */
export function portlariKur(env: Env, fetchIslevi?: FetchIslevi): IletisimPortlari | undefined {
  if (!env.CONTACT_TO || !env.TURNSTILE_SECRET_KEY) return undefined;
  return {
    turnstile: turnstileDogrulayici(env.TURNSTILE_SECRET_KEY, fetchIslevi),
    postaci: postaci({ baglama: env.CONTACT_EMAIL, kime: env.CONTACT_TO, alanAdi: env.ALAN_ADI }),
    hizSiniri: hizSiniri(env.HIZ_SINIRI),
  };
}

async function hamAlanlar(istek: Request): Promise<Record<string, unknown> | undefined> {
  const bayt = await istek.arrayBuffer();
  if (bayt.byteLength > EN_BUYUK_GOVDE) return undefined;
  const metin = new TextDecoder().decode(bayt);
  if ((istek.headers.get("content-type") ?? "").includes("application/json")) {
    try {
      const veri: unknown = JSON.parse(metin);
      return typeof veri === "object" && veri !== null ? (veri as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return Object.fromEntries(new URLSearchParams(metin));
}

const jsonMu = (istek: Request): boolean =>
  (istek.headers.get("content-type") ?? "").includes("application/json");

function yanitla(istek: Request, dil: Dil, sonuc: Sonuc): Response {
  if (!jsonMu(istek)) return yonlendir(`/${dil}/iletisim/#${sonuc.durum}`);
  const ek = sonuc.durum === "cok-fazla" ? { "retry-after": "60" } : {};
  return jsonYanit(DURUM_KODU[sonuc.durum], sonuc, ek);
}

/** Aynı kaynaktan olmayan tarayıcı gönderimleri reddedilir (Origin başlığı varsa). */
function kaynakUygun(istek: Request): boolean {
  const kaynak = istek.headers.get("origin");
  return kaynak === null || kaynak === new URL(istek.url).origin;
}

export async function iletisimUcu(
  istek: Request,
  env: Env,
  portlar?: IletisimPortlari,
): Promise<Response> {
  if (istek.method !== "POST") return jsonYanit(405, { hata: "yontem" }, { allow: "POST" });
  if (!kaynakUygun(istek)) return jsonYanit(403, { hata: "kaynak" });
  const kurulu = portlar ?? portlariKur(env);
  if (!kurulu) return jsonYanit(503, { hata: "yapilandirilmamis" });
  const ham = await hamAlanlar(istek);
  if (ham === undefined) return jsonYanit(413, { hata: "govde-cok-buyuk" });
  const anaDil = dilSec(env.ANA_DIL, "en");
  const ayrisma = ayristir(ham, anaDil);
  if (ayrisma.tur === "honeypot") return yanitla(istek, ayrisma.dil, { durum: "gonderildi" });
  if (ayrisma.tur === "gecersiz") {
    return yanitla(istek, ayrisma.dil, { durum: "gecersiz", alanlar: ayrisma.alanlar });
  }
  const ip = istek.headers.get("cf-connecting-ip") ?? undefined;
  return yanitla(istek, ayrisma.girdi.dil, await iletisimIsle(ayrisma.girdi, ip, kurulu));
}
