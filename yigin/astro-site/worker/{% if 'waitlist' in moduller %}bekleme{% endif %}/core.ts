// Bekleme listesi çekirdeği (saf): çift onaylı kayıt, onay, abonelikten çıkma/silme ve onaysız kayıt
// süresi. G/Ç yok: depo (D1), onay e-postası, Turnstile, hız sınırı, belirteç ve saat PORT arkasındadır.
// Ödeme ya da başka kişisel veri toplanmaz: yalnız e-posta adresi ve dil.
import type { Dil, HizSiniri, TurnstileDogrulayici } from "../core/iletisim";
import { dilSec } from "../core/iletisim";

/** Onaylanmamış kayıt bu süreden sonra silinir (scheduled temizlik). */
export const ONAY_SURESI_MS = 48 * 60 * 60 * 1000;

export interface Kayit {
  eposta: string;
  dil: Dil;
  durum: "onay-bekliyor" | "onayli";
  onayBelirteci: string;
  cikisBelirteci: string;
  /** Oluşturma zamanı (ms, epoch). */
  olusturma: number;
}

export interface BeklemeDeposu {
  /** false: bu e-posta zaten kayıtlı (ikinci kayıt eklenmez). */
  ekle(kayit: Kayit): Promise<boolean>;
  /** Onay belirteciyle kaydı onaylar; kaydın dilini döndürür, belirteç yoksa undefined. */
  onayla(belirtec: string): Promise<Dil | undefined>;
  /** Çıkış belirteciyle kaydı TAMAMEN siler; kaydın dilini döndürür, yoksa undefined. */
  sil(belirtec: string): Promise<Dil | undefined>;
  /** `sinir` (ms) öncesinde oluşturulmuş ONAYSIZ kayıtları siler; silinen sayısını döndürür. */
  onaysizlariSil(sinir: number): Promise<number>;
}

export interface OnayMesaji {
  eposta: string;
  dil: Dil;
  onayUrl: string;
  cikisUrl: string;
}

/** Onay e-postasını gönderir (gerçek adaptör ucu.ts'de; testte sahte). */
export interface OnayGondericisi {
  gonder(mesaj: OnayMesaji): Promise<void>;
}

export interface BeklemePortlari {
  depo: BeklemeDeposu;
  onay: OnayGondericisi;
  turnstile: TurnstileDogrulayici;
  hizSiniri: HizSiniri;
  /** Tahmin edilemez, URL'ye güvenli belirteç (32+ onaltılık karakter). */
  belirtec: () => string;
  simdi: () => number;
}

export type KayitDurumu = "kontrol-et" | "gecersiz" | "dogrulama-hatasi" | "cok-fazla" | "hata";

export interface KayitGirdisi {
  eposta: string;
  jeton: string;
  dil: Dil;
  ip: string | undefined;
  /** Sitenin kök adresi (onay bağlantıları için), sonda eğik çizgi yok. */
  kok: string;
}

const EPOSTA = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const BELIRTEC = /^[a-f0-9]{32,64}$/;

const metin = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export type BeklemeAyristirma =
  | { tur: "tamam"; eposta: string; jeton: string; dil: Dil }
  | { tur: "honeypot"; dil: Dil }
  | { tur: "gecersiz"; dil: Dil };

/** Ham alanlardan (`eposta`, `website` honeypot, `cf-turnstile-response`, `dil`) girdi çıkarır. */
export function ayristirBekleme(ham: Record<string, unknown>, anaDil: Dil): BeklemeAyristirma {
  const dil = dilSec(ham.dil, anaDil);
  if (metin(ham.website) !== "") return { tur: "honeypot", dil };
  const eposta = metin(ham.eposta).toLowerCase();
  if (eposta.length > 200 || !EPOSTA.test(eposta)) return { tur: "gecersiz", dil };
  return { tur: "tamam", eposta, jeton: metin(ham["cf-turnstile-response"]), dil };
}

/** Belirteç biçimi geçerli mi? (Veritabanına gitmeden önce elenir.) */
export const belirtecGecerli = (b: string | null | undefined): b is string =>
  typeof b === "string" && BELIRTEC.test(b);

async function turnstileSonucu(p: BeklemePortlari, g: KayitGirdisi): Promise<boolean | undefined> {
  if (g.jeton === "") return false;
  try {
    return await p.turnstile.dogrula(g.jeton, g.ip);
  } catch {
    return undefined;
  }
}

/** Kayıt: hız sınırı -> Turnstile -> depo -> onay e-postası. Var olan adres sızdırılmaz (hep "kontrol-et"). */
export async function kaydol(g: KayitGirdisi, p: BeklemePortlari): Promise<KayitDurumu> {
  if (!(await p.hizSiniri.izinVer(`bekleme:${g.ip ?? "bilinmeyen"}`))) return "cok-fazla";
  const gecerli = await turnstileSonucu(p, g);
  if (gecerli === undefined) return "hata";
  if (!gecerli) return "dogrulama-hatasi";
  const kayit: Kayit = {
    eposta: g.eposta,
    dil: g.dil,
    durum: "onay-bekliyor",
    onayBelirteci: p.belirtec(),
    cikisBelirteci: p.belirtec(),
    olusturma: p.simdi(),
  };
  try {
    if (!(await p.depo.ekle(kayit))) return "kontrol-et";
    await p.onay.gonder({
      eposta: kayit.eposta,
      dil: kayit.dil,
      onayUrl: `${g.kok}/api/bekleme/onayla?t=${kayit.onayBelirteci}`,
      cikisUrl: `${g.kok}/api/bekleme/cik?t=${kayit.cikisBelirteci}`,
    });
  } catch {
    return "hata";
  }
  return "kontrol-et";
}

export type BaglantiSonucu = { durum: "tamam" | "gecersiz-baglanti"; dil: Dil | undefined };

/** Onay bağlantısı: geçerli belirteç kaydı `onayli` yapar. */
export async function onayla(
  belirtec: string | null,
  depo: BeklemeDeposu,
): Promise<BaglantiSonucu> {
  if (!belirtecGecerli(belirtec)) return { durum: "gecersiz-baglanti", dil: undefined };
  const dil = await depo.onayla(belirtec);
  return dil === undefined ? { durum: "gecersiz-baglanti", dil } : { durum: "tamam", dil };
}

/** Çıkış bağlantısı: kaydı (e-posta dahil) tamamen siler. */
export async function cik(belirtec: string | null, depo: BeklemeDeposu): Promise<BaglantiSonucu> {
  if (!belirtecGecerli(belirtec)) return { durum: "gecersiz-baglanti", dil: undefined };
  const dil = await depo.sil(belirtec);
  return dil === undefined ? { durum: "gecersiz-baglanti", dil } : { durum: "tamam", dil };
}

/** Onay e-postası metni (üç dil). Bağlantılar dışarıdan verilir; başlık enjeksiyonu için e-posta tek satırdır. */
export function onayMetni(m: OnayMesaji): { konu: string; metin: string } {
  const sablonlar: Record<Dil, { konu: string; govde: string; cik: string }> = {
    tr: {
      konu: "Bekleme listesi: kaydınızı onaylayın",
      govde: "Kaydınızı onaylamak için bağlantıya tıklayın:",
      cik: "Bu isteği siz yapmadıysanız yok sayın ya da kaydı silin:",
    },
    en: {
      konu: "Waiting list: confirm your entry",
      govde: "Click the link to confirm your entry:",
      cik: "If this was not you, ignore this email or delete the entry:",
    },
    de: {
      konu: "Warteliste: Eintrag bestätigen",
      govde: "Klicken Sie zum Bestätigen auf den Link:",
      cik: "Falls Sie das nicht waren, ignorieren Sie die E-Mail oder löschen Sie den Eintrag:",
    },
  };
  const s = sablonlar[m.dil];
  return { konu: s.konu, metin: `${s.govde}\n${m.onayUrl}\n\n${s.cik}\n${m.cikisUrl}\n` };
}
