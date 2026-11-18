import { describe, expect, it } from "vitest";
import { createLocalStorageTaskStore, STORAGE_KEY } from "./local-storage-store.ts";
import { YEDEK_SURUMU, yedegiYaz } from "./yedek.ts";

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(STORAGE_KEY, initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const NOW = 1_700_000_000_000;
const open = (storage: ReturnType<typeof fakeStorage>) =>
  createLocalStorageTaskStore(storage, () => NOW);
const KARANTINA = `${STORAGE_KEY}.karantina.${NOW}`;

describe("localStorage adaptörü", () => {
  it("yazdığını geri okur ve sürümlü biçimde saklar", async () => {
    const storage = fakeStorage();
    const store = open(storage);
    const tasks = [{ id: "1", title: "a", done: false, createdAt: 1 }];
    await store.save(tasks);
    expect(JSON.parse(storage.data.get(STORAGE_KEY) ?? "null").surum).toBe(YEDEK_SURUMU);
    expect(await store.load()).toEqual({ tasks, quarantine: null });
  });

  it("boş depoda boş liste döner, karantina açmaz", async () => {
    const storage = fakeStorage();
    expect(await open(storage).load()).toEqual({ tasks: [], quarantine: null });
    expect([...storage.data.keys()]).toEqual([]);
  });

  it("eski sürüm (v1) kaydı göç ettirerek okur, karantinaya almaz", async () => {
    const v1 = JSON.stringify({
      surum: 1,
      tasks: [{ id: "1", title: "a", done: true, createdAt: 2 }],
    });
    const sonuc = await open(fakeStorage(v1)).load();
    expect(sonuc.quarantine).toBeNull();
    expect(sonuc.tasks).toHaveLength(1);
  });
});

describe("karantina: okunamayan veri silinmez", () => {
  const durumlar: [string, string, string][] = [
    ["bozuk JSON", "{bozuk", "bozuk-json"],
    ["yanlış şema", '{"surum":2,"gorevler":[{"id":1}]}', "yanlis-sema"],
    [
      "gelecek sürüm",
      yedegiYaz([]).replace(`"surum":${YEDEK_SURUMU}`, '"surum":99'),
      "gelecek-surum",
    ],
  ];

  for (const [ad, raw, reason] of durumlar) {
    it(`${ad}: veri '<anahtar>.karantina.<zaman>' anahtarına taşınır ve bildirilir`, async () => {
      const storage = fakeStorage(raw);
      const sonuc = await open(storage).load();
      expect(sonuc).toEqual({ tasks: [], quarantine: { key: KARANTINA, reason } });
      expect(storage.data.get(KARANTINA)).toBe(raw);
      expect(storage.data.has(STORAGE_KEY)).toBe(false);
    });
  }

  it("karantinadan sonra ikinci okuma bildirim vermez ve yeni kayıt karantinayı ezmez", async () => {
    const storage = fakeStorage("{bozuk");
    const store = open(storage);
    await store.load();
    expect((await store.load()).quarantine).toBeNull();
    await store.save([{ id: "1", title: "a", done: false, createdAt: 1 }]);
    expect(storage.data.get(KARANTINA)).toBe("{bozuk");
  });

  it("karantina kopyası yazılamazsa asıl veri yerinde kalır", async () => {
    const storage = fakeStorage("{bozuk");
    const kota = {
      ...storage,
      setItem: () => {
        throw new Error("kota");
      },
    };
    await expect(createLocalStorageTaskStore(kota, () => NOW).load()).rejects.toThrow("kota");
    expect(storage.data.get(STORAGE_KEY)).toBe("{bozuk");
  });
});
