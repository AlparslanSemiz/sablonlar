import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  addTask,
  countOpen,
  filterTasks,
  MAX_TITLE_LENGTH,
  type Task,
  TaskFilterSchema,
  TaskListSchema,
  toggleTask,
} from "./core.ts";

const make = (id: string, done = false): Task => ({ id, title: `t-${id}`, done, createdAt: 1 });

describe("addTask", () => {
  it("başlığı kırpıp listeye ekler", () => {
    const result = addTask([], { title: "  süt al ", id: "a", now: 5 });
    expect(result).toEqual({
      ok: true,
      value: [{ id: "a", title: "süt al", done: false, createdAt: 5 }],
    });
  });

  it("boş başlığı reddeder", () => {
    expect(addTask([], { title: "   ", id: "a", now: 1 })).toEqual({ ok: false, error: "empty" });
  });

  it("sınırdaki başlığı kabul, aşanı reddeder", () => {
    const at = "x".repeat(MAX_TITLE_LENGTH);
    expect(addTask([], { title: at, id: "a", now: 1 }).ok).toBe(true);
    expect(addTask([], { title: `${at}x`, id: "a", now: 1 })).toEqual({
      ok: false,
      error: "too-long",
    });
  });

  it("girdi listesini değiştirmez", () => {
    const list = [make("1")];
    addTask(list, { title: "b", id: "2", now: 1 });
    expect(list).toHaveLength(1);
  });
});

describe("toggleTask / filterTasks / countOpen", () => {
  const list = [make("1"), make("2", true)];

  it("yalnız verilen görevi çevirir", () => {
    expect(toggleTask(list, "1").map((x) => x.done)).toEqual([true, true]);
    expect(toggleTask(list, "yok")).toEqual(list);
  });

  it("filtreler", () => {
    expect(filterTasks(list, "all")).toHaveLength(2);
    expect(filterTasks(list, "open").map((x) => x.id)).toEqual(["1"]);
    expect(filterTasks(list, "done").map((x) => x.id)).toEqual(["2"]);
  });

  it("açık görevleri sayar", () => {
    expect(countOpen(list)).toBe(1);
  });
});

describe("şemalar", () => {
  it("geçersiz görevi reddeder", () => {
    expect(
      TaskListSchema.safeParse([{ id: "", title: "a", done: false, createdAt: 1 }]).success,
    ).toBe(false);
    expect(TaskFilterSchema.safeParse("hepsi").success).toBe(false);
  });
});

describe("CSP uyumu", () => {
  it("zod JIT'i kapalıdır (new Function yoklaması CSP ihlali üretir)", () => {
    expect(z.config().jitless).toBe(true);
  });
});
