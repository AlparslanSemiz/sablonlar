import { describe, expect, it } from "vitest";
import { createLocalStorageTaskStore, STORAGE_KEY } from "./local-storage-store.ts";

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(STORAGE_KEY, initial);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("localStorage adaptörü", () => {
  it("yazdığını geri okur", async () => {
    const store = createLocalStorageTaskStore(fakeStorage());
    const tasks = [{ id: "1", title: "a", done: false, createdAt: 1 }];
    await store.save(tasks);
    expect(await store.load()).toEqual(tasks);
  });

  it("boş depoda boş liste döner", async () => {
    expect(await createLocalStorageTaskStore(fakeStorage()).load()).toEqual([]);
  });

  it("bozuk JSON ve şemaya uymayan veriyi boş sayar", async () => {
    expect(await createLocalStorageTaskStore(fakeStorage("{bozuk")).load()).toEqual([]);
    expect(await createLocalStorageTaskStore(fakeStorage('[{"id":1}]')).load()).toEqual([]);
  });
});
