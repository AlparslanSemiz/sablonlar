import type { QuarantineNotice, Task, TaskStore } from "./core.ts";
import { yedegiOku, yedegiYaz } from "./yedek.ts";

// Platform portları (docs/adr/0009). Arayüzler burada durur; adaptörler src/platform/ altındadır
// ve features/ platform/'u import etmez (depcruise: features-not-to-platform).

/** Yedek dosyasının kullanıcıya nasıl verildiği: seçilen dosyaya yazıldı, indirildi ya da vazgeçildi. */
export type DosyaSonucu = "kaydedildi" | "indirildi" | "iptal";

export interface DosyaPortu {
  kaydet(dosyaAdi: string, metin: string): Promise<DosyaSonucu>;
}

export type BildirimIzni = "verildi" | "reddedildi" | "desteklenmiyor";

export interface BildirimPortu {
  /** İzin penceresi yalnız kullanıcı eyleminden sonra çağrılmalıdır. */
  izinIste(): Promise<BildirimIzni>;
  /** İzin yoksa göstermez ve false döner. */
  goster(baslik: string, govde: string): Promise<boolean>;
}

/** Tarayıcı kotası temizlenirken verinin silinmemesi: `navigator.storage.persist()` karşılığı. */
export interface KaliciDepoPortu {
  kaliciIste(): Promise<boolean>;
}

export type GuncellemeDurumu = { tur: "yok" } | { tur: "hazir"; surum?: string };

/** Yeni sürümün (service worker ya da Tauri updater) hazır olduğunu bildirir ve uygular. */
export interface GuncellemePortu {
  abone(dinleyici: (durum: GuncellemeDurumu) => void): () => void;
  uygula(): Promise<void>;
}

/** Anahtar-değer metin deposu: IndexedDB ve Tauri adaptörleri yalnız bunu uygular. */
export interface HamDepo {
  oku(anahtar: string): Promise<string | null>;
  yaz(anahtar: string, metin: string): Promise<void>;
  sil(anahtar: string): Promise<void>;
}

/**
 * `HamDepo` üstünde `TaskStore`: okunan veri zod ile ayrıştırılır, okunamayan veri silinmez,
 * `<anahtar>.karantina.<zaman>` anahtarına taşınır (docs/adr/0008).
 */
export function taskStoreOlustur(ham: HamDepo, anahtar: string, simdi: () => number): TaskStore {
  async function karantinayaAl(metin: string, neden: QuarantineNotice["reason"]) {
    const hedef = `${anahtar}.karantina.${simdi()}`;
    await ham.yaz(hedef, metin);
    await ham.sil(anahtar);
    return { tasks: [] as Task[], quarantine: { key: hedef, reason: neden } };
  }
  return {
    async load() {
      const metin = await ham.oku(anahtar);
      if (metin === null) return { tasks: [], quarantine: null };
      const sonuc = yedegiOku(metin);
      return sonuc.ok
        ? { tasks: sonuc.value, quarantine: null }
        : karantinayaAl(metin, sonuc.error);
    },
    async save(tasks) {
      await ham.yaz(anahtar, yedegiYaz(tasks));
    },
  };
}
