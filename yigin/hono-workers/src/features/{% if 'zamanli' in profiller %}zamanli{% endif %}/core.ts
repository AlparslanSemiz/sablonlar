import type { Result } from "../../shared/result";

// Saf kurallar + port'lar. Framework, veritabanı, ağ ve çalışma ortamı bilgisi yok.

/** Zamanlanmış iş. `cron` değeri wrangler.jsonc `triggers.crons` içindeki satırla birebir aynıdır. */
export type Is = { ad: string; cron: string; mesaj: string };

/** Örnek iş; ürün kendi işlerini ekler. Her `cron` wrangler.jsonc'ta da yazılır (core.test.ts denetler). */
export const ISLER: readonly Is[] = [
  { ad: "gunluk-ozet", cron: "0 6 * * *", mesaj: "Günlük iş çalıştı." },
];

/** Çalışma kayıtları bu kadar gün saklanır, sonra her çalışmada parti parti silinir. */
export const SAKLAMA_GUN = 30;
/** `calisiyor` kaydı bu süreden eskiyse çöken bir çalışmadan kalmıştır; yeniden talep edilebilir. */
const TAKILMA_MS = 15 * 60 * 1000;
/** Temizlikte bir D1 ifadesinin silebileceği en çok satır. */
export const PARTI_BOYUTU = 200;
/** Bir çalışmada en çok kaç temizlik partisi (CPU ve alt istek bütçesi). */
export const MAKS_PARTI = 5;
/** Bir çalışmanın saat bütçesi (ms); aşılınca kalan partiler sonraki çalışmaya kalır. */
export const ZAMAN_BUTCESI_MS = 5000;

export type Olay = { cron: string; scheduledTime: number };
export type Durum = "calisiyor" | "tamam" | "hata";
export type BildirimHatasi = "kanal_yok" | "gonderilemedi";
export type TalepKaydi = {
  anahtar: string;
  cron: string;
  zamanlandi: string; // ISO 8601, UTC
  basladi: string;
  takilmaSiniri: string;
};
export type SonCalisma = { cron: string; zamanlandi: string; durum: Durum };

// Port'lar: onları kullanan taraf (çekirdek) tanımlar; d1-store.ts ve bildirim.ts uygular.
export type ZamanliStore = {
  /**
   * İş anahtarını tek seferlik alır: kayıt yoksa eklenir; `hata` ya da takılmış `calisiyor` ise
   * yeniden alınır. Başka bir çalışma tutuyorsa ya da iş `tamam` ise `false` döner.
   */
  talepEt(talep: TalepKaydi): Promise<boolean>;
  isaretle(anahtar: string, durum: Durum, bitti: string): Promise<void>;
  sonCalisma(): Promise<SonCalisma | undefined>;
  /** `oncesi`nden eski en çok `limit` kaydı siler; silinen sayıyı döner. */
  temizle(oncesi: string, limit: number): Promise<number>;
};

export type Bildirici = { gonder(mesaj: string): Promise<Result<void, BildirimHatasi>> };

export function isBul(cron: string): Is | undefined {
  return ISLER.find((is) => is.cron === cron);
}

/** Aynı cron + aynı planlı an = aynı iş; Cloudflare aynı tetiği yeniden verirse anahtar aynıdır. */
export function isAnahtari(cron: string, scheduledTime: number): string {
  return `${cron}|${new Date(scheduledTime).toISOString()}`;
}

export function saklamaSiniri(now: Date): string {
  return new Date(now.getTime() - SAKLAMA_GUN * 24 * 60 * 60 * 1000).toISOString();
}

export function takilmaSiniri(now: Date): string {
  return new Date(now.getTime() - TAKILMA_MS).toISOString();
}

export function butceBitti(baslangicMs: number, simdiMs: number): boolean {
  return simdiMs - baslangicMs >= ZAMAN_BUTCESI_MS;
}

/** Sabit zamanlı karşılaştırma: uzunluk dışında erken çıkış yok. Sır tanımlı değilse hep `false`. */
export function sirEsit(gelen: string | undefined, beklenen: string | undefined): boolean {
  if (gelen === undefined || beklenen === undefined || beklenen === "") return false;
  const a = new TextEncoder().encode(gelen);
  const b = new TextEncoder().encode(beklenen);
  let fark = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) fark |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return fark === 0;
}

/** Yalnız yapılandırılmış sohbetten gelen komutlar işlenir; başka sohbet yok sayılır. */
export function sohbetIzinli(gelen: string, izinli: string | undefined): boolean {
  return izinli !== undefined && izinli !== "" && gelen === izinli;
}

export type TelegramKomut = "durum" | "yok";

export function telegramKomutu(metin: string): TelegramKomut {
  return /^\/durum(@\w+)?\s*$/.test(metin) ? "durum" : "yok";
}

export function durumMetni(son: SonCalisma | undefined): string {
  if (son === undefined) return "Henüz çalışan iş yok.";
  return `Son iş: ${son.cron} (${son.zamanlandi}) durum: ${son.durum}`;
}
