import type { TaskStore } from "../../features/tasks/core.ts";
import type { HamDepo, KaliciDepoPortu } from "../../features/tasks/portlar.ts";
import { taskStoreOlustur } from "../../features/tasks/portlar.ts";

const DEPO_ADI = "kv";
const SURUM = 1;

/** `indexedDB` ve kayıtlı veritabanı bağlantısı için gereken en küçük yüzey (testte sahtesi yazılır). */
type Fabrika = Pick<IDBFactory, "open">;

function baglantiAc(fabrika: Fabrika, veritabani: string): Promise<IDBDatabase> {
  return new Promise((coz, red) => {
    const istek = fabrika.open(veritabani, SURUM);
    istek.onupgradeneeded = () => {
      if (!istek.result.objectStoreNames.contains(DEPO_ADI))
        istek.result.createObjectStore(DEPO_ADI);
    };
    istek.onsuccess = () => coz(istek.result);
    istek.onerror = () => red(istek.error ?? new Error("indexeddb açılamadı"));
  });
}

/** Tek işlem; sonuç, işlem tamamlanınca (kalıcı yazım) çözülür. */
function islem<T>(
  db: IDBDatabase,
  mod: IDBTransactionMode,
  is: (depo: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((coz, red) => {
    const tx = db.transaction(DEPO_ADI, mod);
    const istek = is(tx.objectStore(DEPO_ADI));
    tx.oncomplete = () => coz(istek.result);
    tx.onerror = () => red(tx.error ?? new Error("indexeddb işlemi başarısız"));
    tx.onabort = () => red(tx.error ?? new Error("indexeddb işlemi iptal edildi"));
  });
}

function hamDepo(fabrika: Fabrika, veritabani: string): HamDepo {
  let baglanti: Promise<IDBDatabase> | null = null;
  const db = () => {
    baglanti ??= baglantiAc(fabrika, veritabani);
    return baglanti;
  };
  return {
    async oku(anahtar) {
      const deger = await islem<unknown>(await db(), "readonly", (d) => d.get(anahtar));
      return typeof deger === "string" ? deger : null;
    },
    async yaz(anahtar, metin) {
      await islem(await db(), "readwrite", (d) => d.put(metin, anahtar));
    },
    async sil(anahtar) {
      await islem(await db(), "readwrite", (d) => d.delete(anahtar));
    },
  };
}

/**
 * IndexedDB adaptörü: tek anahtarda şema sürümlü JSON (yedek.ts biçimi, zod ile okunur).
 * `tasinacak` verilirse ve IndexedDB boşsa, eski depodaki (localStorage) veri bir kez kopyalanır;
 * eski veri silinmez (docs/adr/0003 çıkış planı).
 */
export function createIndexedDbTaskStore(
  fabrika: Fabrika,
  anahtar: string,
  simdi: () => number,
  tasinacak?: TaskStore,
): TaskStore {
  const ham = hamDepo(fabrika, anahtar);
  const depo = taskStoreOlustur(ham, anahtar, simdi);
  if (tasinacak === undefined) return depo;
  return {
    async load() {
      // Yalnız kayıt hiç yokken taşınır: kullanıcı listeyi boşaltırsa eski veri geri gelmez.
      if ((await ham.oku(anahtar)) !== null) return depo.load();
      const eski = await tasinacak.load();
      if (eski.tasks.length > 0) await depo.save(eski.tasks);
      return eski;
    },
    save: (tasks) => depo.save(tasks),
  };
}

/** `navigator.storage.persist()`: tarayıcı kotası temizlerken veriyi korur. Desteklenmiyorsa false. */
export function createKaliciDepo(
  yonetici: Pick<StorageManager, "persist" | "persisted"> | undefined,
): KaliciDepoPortu {
  return {
    async kaliciIste() {
      if (yonetici === undefined) return false;
      try {
        return (await yonetici.persisted()) || (await yonetici.persist());
      } catch {
        return false;
      }
    },
  };
}
