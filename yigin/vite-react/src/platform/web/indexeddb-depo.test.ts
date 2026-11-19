import { describe, expect, it } from "vitest";
import type { Task, TaskStore } from "../../features/tasks/core.ts";
import { yedegiYaz } from "../../features/tasks/yedek.ts";
import { createIndexedDbTaskStore, createKaliciDepo } from "./indexeddb-depo.ts";

const ANAHTAR = "urun.tasks.v1";
const SIMDI = 1_700_000_000_000;
const gorev = (id: string): Task => ({ id, title: `t-${id}`, done: false, createdAt: 1 });

/** Yalnız adaptörün kullandığı IndexedDB yüzeyi: open, createObjectStore, transaction, get/put/delete. */
function sahteIndexedDb(baslangic: Record<string, string> = {}, hata?: "ac" | "yaz") {
  const kayit = new Map<string, unknown>(Object.entries(baslangic));
  let acilma = 0;
  const depo = {
    get: (k: string) => istek(() => kayit.get(k)),
    put: (v: unknown, k: string) =>
      istek(() => void kayit.set(k, v), hata === "yaz" ? "yazim hatasi" : undefined),
    delete: (k: string) => istek(() => void kayit.delete(k)),
  };
  function istek<T>(is: () => T, hataMesaji?: string) {
    const r = {
      result: undefined as T | undefined,
      error: null as Error | null,
      islem: () => {
        if (hataMesaji !== undefined) return false;
        r.result = is();
        return true;
      },
    };
    return r as unknown as IDBRequest<T> & { islem: () => boolean };
  }
  const fabrika = {
    open() {
      acilma += 1;
      const r: Record<string, unknown> = {
        result: undefined,
        error: hata === "ac" ? new Error("kota") : null,
      };
      queueMicrotask(() => {
        if (hata === "ac") return (r.onerror as () => void)();
        r.result = {
          objectStoreNames: { contains: () => false },
          createObjectStore: () => depo,
          transaction: () => {
            const tx: Record<string, unknown> = {
              error: null,
              objectStore: () => ({
                get: (k: string) => bekle(tx, depo.get(k)),
                put: (v: unknown, k: string) => bekle(tx, depo.put(v, k)),
                delete: (k: string) => bekle(tx, depo.delete(k)),
              }),
            };
            return tx;
          },
        };
        (r.onupgradeneeded as () => void)();
        (r.onsuccess as () => void)();
      });
      return r as unknown as IDBOpenDBRequest;
    },
  };
  function bekle(tx: Record<string, unknown>, r: IDBRequest & { islem: () => boolean }) {
    queueMicrotask(() => {
      if (r.islem()) (tx.oncomplete as () => void)();
      else {
        tx.error = new Error("yazim hatasi");
        (tx.onerror as () => void)();
      }
    });
    return r;
  }
  return { fabrika, kayit, acilmaSayisi: () => acilma };
}

describe("createIndexedDbTaskStore", () => {
  it("boş depoda boş liste döner, kaydeder ve geri okur (şema sürümlü JSON)", async () => {
    const idb = sahteIndexedDb();
    const depo = createIndexedDbTaskStore(idb.fabrika, ANAHTAR, () => SIMDI);
    expect(await depo.load()).toEqual({ tasks: [], quarantine: null });
    await depo.save([gorev("a")]);
    expect(idb.kayit.get(ANAHTAR)).toBe(yedegiYaz([gorev("a")]));
    expect((await depo.load()).tasks).toEqual([gorev("a")]);
  });

  it("bağlantıyı yeniden kullanır (her işlemde veritabanı açılmaz)", async () => {
    const idb = sahteIndexedDb();
    const depo = createIndexedDbTaskStore(idb.fabrika, ANAHTAR, () => SIMDI);
    await depo.load();
    await depo.save([]);
    await depo.load();
    expect(idb.acilmaSayisi()).toBe(1);
  });

  it("bozuk veri silinmez: karantina anahtarına taşınır ve bildirilir", async () => {
    const idb = sahteIndexedDb({ [ANAHTAR]: "{bozuk" });
    const depo = createIndexedDbTaskStore(idb.fabrika, ANAHTAR, () => SIMDI);
    const sonuc = await depo.load();
    const karantina = `${ANAHTAR}.karantina.${SIMDI}`;
    expect(sonuc).toEqual({ tasks: [], quarantine: { key: karantina, reason: "bozuk-json" } });
    expect(idb.kayit.get(karantina)).toBe("{bozuk");
    expect(idb.kayit.has(ANAHTAR)).toBe(false);
  });

  it("yazma hatası çağırana fırlatılır", async () => {
    const idb = sahteIndexedDb({}, "yaz");
    const depo = createIndexedDbTaskStore(idb.fabrika, ANAHTAR, () => SIMDI);
    await expect(depo.save([gorev("a")])).rejects.toThrow("yazim hatasi");
  });

  it("veritabanı açılamazsa okuma hata verir", async () => {
    const idb = sahteIndexedDb({}, "ac");
    const depo = createIndexedDbTaskStore(idb.fabrika, ANAHTAR, () => SIMDI);
    await expect(depo.load()).rejects.toThrow("kota");
  });
});

describe("eski depodan (localStorage) bir kez taşıma", () => {
  const eskiDepo = (tasks: Task[]): TaskStore => ({
    load: async () => ({ tasks, quarantine: null }),
    save: async () => undefined,
  });

  it("IndexedDB'de kayıt yokken eski veriyi kopyalar, eski depo silinmez", async () => {
    const idb = sahteIndexedDb();
    const depo = createIndexedDbTaskStore(
      idb.fabrika,
      ANAHTAR,
      () => SIMDI,
      eskiDepo([gorev("e")]),
    );
    expect((await depo.load()).tasks).toEqual([gorev("e")]);
    expect(idb.kayit.get(ANAHTAR)).toBe(yedegiYaz([gorev("e")]));
  });

  it("kullanıcı listeyi boşalttıktan sonra eski veri geri gelmez", async () => {
    const idb = sahteIndexedDb();
    const depo = createIndexedDbTaskStore(
      idb.fabrika,
      ANAHTAR,
      () => SIMDI,
      eskiDepo([gorev("e")]),
    );
    await depo.load();
    await depo.save([]);
    expect((await depo.load()).tasks).toEqual([]);
  });

  it("yeni depoda kayıt varsa eski depoya bakılmaz", async () => {
    const idb = sahteIndexedDb({ [ANAHTAR]: yedegiYaz([gorev("y")]) });
    const depo = createIndexedDbTaskStore(
      idb.fabrika,
      ANAHTAR,
      () => SIMDI,
      eskiDepo([gorev("e")]),
    );
    expect((await depo.load()).tasks).toEqual([gorev("y")]);
  });

  it("eski depo boşsa hiçbir şey yazılmaz", async () => {
    const idb = sahteIndexedDb();
    const depo = createIndexedDbTaskStore(idb.fabrika, ANAHTAR, () => SIMDI, eskiDepo([]));
    expect(await depo.load()).toEqual({ tasks: [], quarantine: null });
    expect(idb.kayit.size).toBe(0);
  });
});

describe("createKaliciDepo", () => {
  const yonetici = (persisted: boolean, persist: boolean | "hata") => {
    const cagrilar: string[] = [];
    return {
      cagrilar,
      persisted: async () => {
        cagrilar.push("persisted");
        return persisted;
      },
      persist: async () => {
        cagrilar.push("persist");
        if (persist === "hata") throw new Error("izin");
        return persist;
      },
    };
  };

  it("zaten kalıcıysa yeniden istemez", async () => {
    const y = yonetici(true, false);
    expect(await createKaliciDepo(y).kaliciIste()).toBe(true);
    expect(y.cagrilar).toEqual(["persisted"]);
  });

  it("kalıcı değilse persist ister ve sonucu döner", async () => {
    expect(await createKaliciDepo(yonetici(false, true)).kaliciIste()).toBe(true);
    expect(await createKaliciDepo(yonetici(false, false)).kaliciIste()).toBe(false);
  });

  it("desteklenmiyorsa ya da persist hata verirse false", async () => {
    expect(await createKaliciDepo(undefined).kaliciIste()).toBe(false);
    expect(await createKaliciDepo(yonetici(false, "hata")).kaliciIste()).toBe(false);
  });
});
