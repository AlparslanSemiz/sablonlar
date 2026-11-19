// İletişim portlarının gerçek adaptörleri (G/Ç burada): Turnstile siteverify, send_email bağlaması,
// Workers Rate Limiting bağlaması. Testte hepsi sahte ile değiştirilir; ağ ve gerçek e-posta yoktur.
import type { EpostaBaglamasi, HizBaglamasi } from "../cloudflare-email";
import type { EpostaMesaji, HizSiniri, Postaci, TurnstileDogrulayici } from "../core/iletisim";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export type FetchIslevi = (girdi: string, secenek: RequestInit) => Promise<Response>;

export function turnstileDogrulayici(
  gizliAnahtar: string,
  fetchIslevi: FetchIslevi = (g, s) => fetch(g, s),
): TurnstileDogrulayici {
  return {
    async dogrula(jeton, ip) {
      const govde = new URLSearchParams({ secret: gizliAnahtar, response: jeton });
      if (ip !== undefined) govde.set("remoteip", ip);
      const yanit = await fetchIslevi(SITEVERIFY, {
        method: "POST",
        body: govde,
        signal: AbortSignal.timeout(5000),
      });
      if (!yanit.ok) throw new Error(`siteverify ${yanit.status}`);
      const sonuc = (await yanit.json()) as { success?: boolean };
      return sonuc.success === true;
    },
  };
}

export interface PostaAyari {
  baglama: EpostaBaglamasi;
  /** SECRET CONTACT_TO. */
  kime: string;
  /** Doğrulanmış gönderen alan adı (Email Routing'de etkin). */
  alanAdi: string;
}

export function postaci({ baglama, kime, alanAdi }: PostaAyari): Postaci {
  return {
    async gonder(mesaj: EpostaMesaji) {
      await baglama.send({
        from: `iletisim-formu@${alanAdi}`,
        to: kime,
        subject: mesaj.konu,
        text: mesaj.metin,
        ...(mesaj.yanitAdresi === undefined ? {} : { replyTo: mesaj.yanitAdresi }),
      });
    },
  };
}

export function hizSiniri(baglama: HizBaglamasi): HizSiniri {
  return {
    async izinVer(anahtar) {
      const sonuc = await baglama.limit({ key: anahtar });
      return sonuc.success;
    },
  };
}
