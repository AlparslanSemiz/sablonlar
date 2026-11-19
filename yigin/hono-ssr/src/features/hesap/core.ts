import { err, ok, type Result } from "../../shared/result";

// Hesap çekirdeği: saf kurallar ve portlar. Çerçeve, D1 ve WebCrypto bilmez (kural 1, 3).

export type Kullanici = {
  readonly id: string;
  readonly eposta: string;
  readonly parolaOzeti: string;
  readonly olusturma: string;
};

export type Oturum = {
  readonly id: string;
  readonly kullaniciId: string;
  readonly sonKullanma: number;
};

// Port: kalıcı depo (adaptör: d1-depo.ts).
export interface HesapDeposu {
  kullaniciEkle(k: Kullanici): Promise<Result<void, "eposta-kullanimda">>;
  kullaniciBul(eposta: string): Promise<Kullanici | undefined>;
  parolaGuncelle(kullaniciId: string, parolaOzeti: string): Promise<void>;
  oturumEkle(o: Oturum): Promise<void>;
  oturumBul(id: string): Promise<{ oturum: Oturum; eposta: string } | undefined>;
  oturumUzat(id: string, sonKullanma: number): Promise<void>;
  oturumSil(id: string): Promise<void>;
}

// Port: kriptografi (adaptör: kripto-webcrypto.ts). Özet biçimi bu dosyadadır.
export interface Kripto {
  parolaOzetle(parola: string, tekrar: number): Promise<string>;
  parolaDogrula(parola: string, ozet: string): Promise<boolean>;
  belirtecOzetle(belirtec: string): Promise<string>;
}

const EPOSTA_MAKS = 254;
export const PAROLA_MIN = 10;
export const PAROLA_MAKS = 128;
export const BELIRTEC_BAYT = 32;
const GUN_MS = 86_400_000;
const EPOSTA_BICIMI = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OZET_ONEKI = "pbkdf2-sha256";

export function epostaAyristir(ham: string): Result<string, string> {
  const eposta = ham.trim().toLowerCase();
  if (eposta.length === 0) return err("E-posta gerekli.");
  if (eposta.length > EPOSTA_MAKS || !EPOSTA_BICIMI.test(eposta)) {
    return err("Geçerli bir e-posta adresi gir.");
  }
  return ok(eposta);
}

export function parolaDenetle(parola: string): Result<string, string> {
  if (parola.length < PAROLA_MIN) return err(`Parola en az ${PAROLA_MIN} karakter olmalı.`);
  if (parola.length > PAROLA_MAKS) return err(`Parola en çok ${PAROLA_MAKS} karakter olabilir.`);
  return ok(parola);
}

export type OzetParcalari = { tekrar: number; tuz: string; ozet: string };

export function ozetBicimle(p: OzetParcalari): string {
  return `${OZET_ONEKI}$${p.tekrar}$${p.tuz}$${p.ozet}`;
}

export function ozetCoz(metin: string): OzetParcalari | undefined {
  const [onek, tekrarMetni, tuz, ozet, ...fazla] = metin.split("$");
  const tekrar = Number(tekrarMetni);
  if (onek !== OZET_ONEKI || fazla.length > 0 || !tuz || !ozet) return undefined;
  if (!Number.isInteger(tekrar) || tekrar < 1) return undefined;
  return { tekrar, tuz, ozet };
}

// Eski (daha düşük tekrarlı) özet girişte yeni değerle yeniden üretilir.
export function yenidenOzetlenmeli(ozet: string, hedefTekrar: number): boolean {
  const parcalar = ozetCoz(ozet);
  return parcalar === undefined || parcalar.tekrar < hedefTekrar;
}

// Sabit zamanlı karşılaştırma: uzunluk dışında içerik hakkında zaman bilgisi sızdırmaz.
export function sabitZamanliEsit(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let fark = 0;
  for (let i = 0; i < a.length; i++) fark |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return fark === 0;
}

export function base64url(baytlar: Uint8Array): string {
  let ikili = "";
  for (const b of baytlar) ikili += String.fromCharCode(b);
  return btoa(ikili).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function sonKullanmaHesapla(simdi: number, gun: number): number {
  return simdi + gun * GUN_MS;
}

export type OturumDurumu = "gecersiz" | "gecerli" | "uzatilmali";

// Kayan süre: süresi dolan oturum geçersiz; ömrünün yarısından azı kaldıysa uzatılır.
export function oturumDurumu(oturum: Oturum, simdi: number, gun: number): OturumDurumu {
  if (oturum.sonKullanma <= simdi) return "gecersiz";
  return oturum.sonKullanma - simdi < (gun * GUN_MS) / 2 ? "uzatilmali" : "gecerli";
}

// Her kullanıcı "uye" rolündedir; ürün rol tablosu eklerse burada genişler.
export const VARSAYILAN_ROLLER: readonly string[] = ["uye"];
