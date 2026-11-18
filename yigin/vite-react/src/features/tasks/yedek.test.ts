import { describe, expect, it } from "vitest";
import type { Task, TaskStore } from "./core.ts";
import { exportUseCase, importUseCase, type TaskDeps } from "./use-cases.ts";
import { type Goclar, YEDEK_SURUMU, yedegiOku, yedegiYaz } from "./yedek.ts";

const gorev = (id: string, done = false): Task => ({ id, title: `t-${id}`, done, createdAt: 1 });

function memoryDeps(initial: Task[]) {
  let saved = [...initial];
  let yazma = 0;
  const store: TaskStore = {
    load: async () => ({ tasks: saved, quarantine: null }),
    save: async (tasks) => {
      yazma += 1;
      saved = [...tasks];
    },
  };
  const deps: TaskDeps = { store, newId: () => "x", now: () => 1 };
  return { deps, kayitli: () => saved, yazmaSayisi: () => yazma };
}

describe("yedegiYaz / yedegiOku", () => {
  it("güncel sürümle yazar ve geri okur", () => {
    const tasks = [gorev("1"), gorev("2", true)];
    const metin = yedegiYaz(tasks);
    expect(JSON.parse(metin)).toEqual({ surum: YEDEK_SURUMU, gorevler: tasks });
    expect(yedegiOku(metin)).toEqual({ ok: true, value: tasks });
  });

  it("boş listeyi de geri okur", () => {
    expect(yedegiOku(yedegiYaz([]))).toEqual({ ok: true, value: [] });
  });

  it("v1 dosyasını göç ettirir (tasks -> gorevler)", () => {
    const v1 = JSON.stringify({ surum: 1, tasks: [gorev("1")] });
    expect(yedegiOku(v1)).toEqual({ ok: true, value: [gorev("1")] });
  });

  it("bozuk JSON'u reddeder", () => {
    expect(yedegiOku("{bozuk")).toEqual({ ok: false, error: "bozuk-json" });
    expect(yedegiOku("")).toEqual({ ok: false, error: "bozuk-json" });
  });

  it("yanlış şemayı reddeder: sürüm yok, sürüm sayı değil, görev alanı eksik", () => {
    const hatali = (v: unknown) => yedegiOku(JSON.stringify(v));
    expect(hatali([gorev("1")])).toEqual({ ok: false, error: "yanlis-sema" });
    expect(hatali({ gorevler: [] })).toEqual({ ok: false, error: "yanlis-sema" });
    expect(hatali({ surum: "2", gorevler: [] })).toEqual({ ok: false, error: "yanlis-sema" });
    expect(hatali({ surum: 0, gorevler: [] })).toEqual({ ok: false, error: "yanlis-sema" });
    expect(hatali({ surum: 2, gorevler: [{ id: 1 }] })).toEqual({
      ok: false,
      error: "yanlis-sema",
    });
    expect(hatali({ surum: 1, tasks: "yok" })).toEqual({ ok: false, error: "yanlis-sema" });
  });

  it("gelecek sürümü reddeder, sınırdaki sürümü kabul eder", () => {
    const gelecek = JSON.stringify({ surum: YEDEK_SURUMU + 1, gorevler: [] });
    expect(yedegiOku(gelecek)).toEqual({ ok: false, error: "gelecek-surum" });
    expect(yedegiOku(JSON.stringify({ surum: YEDEK_SURUMU, gorevler: [] })).ok).toBe(true);
  });

  it("göç adımı yoksa ya da hata fırlatırsa göç hatası verir", () => {
    const v1 = JSON.stringify({ surum: 1, tasks: [] });
    const eksik: Goclar = {};
    const bozuk: Goclar = {
      1: () => {
        throw new Error("göç patladı");
      },
    };
    expect(yedegiOku(v1, eksik)).toEqual({ ok: false, error: "goc-hatasi" });
    expect(yedegiOku(v1, bozuk)).toEqual({ ok: false, error: "goc-hatasi" });
  });

  it("göç sürümü kendisi ilerletir (adım sürümü unutsa bile)", () => {
    const goclar: Goclar = { 1: () => ({ surum: 1, gorevler: [] }) };
    expect(yedegiOku(JSON.stringify({ surum: 1 }), goclar)).toEqual({ ok: true, value: [] });
  });
});

describe("içe aktarma atomiktir", () => {
  const eski = [gorev("eski")];
  const hatalar: [string, string, string][] = [
    ["bozuk JSON", "{bozuk", "bozuk-json"],
    ["yanlış şema", JSON.stringify({ surum: 2, gorevler: [{ id: 1 }] }), "yanlis-sema"],
    ["gelecek sürüm", JSON.stringify({ surum: 99, gorevler: [] }), "gelecek-surum"],
  ];

  for (const [ad, metin, hata] of hatalar) {
    it(`${ad}: hata döner, eski veri aynen kalır, depoya yazılmaz`, async () => {
      const { deps, kayitli, yazmaSayisi } = memoryDeps(eski);
      expect(await importUseCase(deps, metin)).toEqual({ ok: false, error: hata });
      expect(kayitli()).toEqual(eski);
      expect(yazmaSayisi()).toBe(0);
    });
  }

  it("başarılı içe aktarma listeyi değiştirir ve v1 dosyasını göç ettirir", async () => {
    const { deps, kayitli } = memoryDeps(eski);
    const sonuc = await importUseCase(deps, JSON.stringify({ surum: 1, tasks: [gorev("yeni")] }));
    expect(sonuc).toEqual({ ok: true, value: [gorev("yeni")] });
    expect(kayitli()).toEqual([gorev("yeni")]);
  });

  it("dışa aktarılan dosya içe aktarılabilir", async () => {
    const kaynak = memoryDeps([gorev("1"), gorev("2", true)]);
    const hedef = memoryDeps([]);
    await importUseCase(hedef.deps, await exportUseCase(kaynak.deps));
    expect(hedef.kayitli()).toEqual(kaynak.kayitli());
  });
});
