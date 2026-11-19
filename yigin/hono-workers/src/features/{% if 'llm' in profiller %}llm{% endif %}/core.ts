import { err, ok, type Result } from "../../shared/result";

// Saf kurallar + port'lar. Framework, veritabanı, ağ ve sağlayıcı bilgisi yok.

/** Günlük sert tavanlar; üçü de `env.ts` ile doğrulanan yapılandırmadan gelir. */
export type Tavan = { gunlukIstek: number; gunlukToken: number; maksCiktiToken: number };
export type Kullanim = { istek: number; token: number };

export type SaglayiciIstegi = { sistem: string; kullanici: string; maksCiktiToken: number };
export type SaglayiciYaniti = { metin: string; girdiToken: number; ciktiToken: number };
export type SaglayiciHatasi = "zaman_asimi" | "saglayici_hatasi" | "gecersiz_yanit";

export type LlmHata =
  | "gecersiz_girdi"
  | "istek_tavani"
  | "token_tavani"
  | "gecersiz_cikti"
  | SaglayiciHatasi;

// Port'lar: çekirdek tanımlar; saglayici-http.ts ve d1-butce.ts uygular. Testte sahtesi verilir.
export type Saglayici = {
  tamamla(istek: SaglayiciIstegi): Promise<Result<SaglayiciYaniti, SaglayiciHatasi>>;
};

export type ButceDeposu = {
  /**
   * Çağrıdan ÖNCE, tek atomik işlemde: bir istek ve `tahmin` token ayırır. Tavan aşılacaksa hiçbir
   * şey ayrılmaz ve `false` döner. Böylece tavan çağrıdan sonra değil önce uygulanır (sert kesici).
   */
  rezerve(gun: string, tahmin: number, tavan: Tavan): Promise<boolean>;
  /** Gerçek kullanım bilinince ayrılan tahmin düzeltilir (negatif = iade). */
  duzelt(gun: string, tokenFark: number): Promise<void>;
  oku(gun: string): Promise<Kullanim>;
};

export const MAKS_GIRDI_KARAKTER = 4000;
// Kaba üst tahmin: Türkçe/İngilizce metinde 1 token en az ~3 karakterdir; fazlası tahmini şişirir (güvenli yön).
const KARAKTER_BASINA_TOKEN = 3;

export function girdiyiDogrula(ham: unknown): Result<string, "gecersiz_girdi"> {
  if (typeof ham !== "string") return err("gecersiz_girdi");
  const metin = ham.trim();
  const gecerli = metin.length > 0 && metin.length <= MAKS_GIRDI_KARAKTER;
  return gecerli ? ok(metin) : err("gecersiz_girdi");
}

export function gunAnahtari(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Çağrının en kötü durum token maliyeti: girdi tahmini + izin verilen en çok çıktı. */
export function tahminiToken(sistem: string, kullanici: string, tavan: Tavan): number {
  const girdi = Math.ceil((sistem.length + kullanici.length) / KARAKTER_BASINA_TOKEN);
  return girdi + tavan.maksCiktiToken;
}

/** Rezervasyon reddedildiğinde hangi tavanın aşıldığı. */
export function butceNedeni(
  kullanim: Kullanim,
  tavan: Tavan,
): Extract<LlmHata, "istek_tavani" | "token_tavani"> {
  return kullanim.istek >= tavan.gunlukIstek ? "istek_tavani" : "token_tavani";
}

export function gercekToken(yanit: SaglayiciYaniti): number {
  return yanit.girdiToken + yanit.ciktiToken;
}
