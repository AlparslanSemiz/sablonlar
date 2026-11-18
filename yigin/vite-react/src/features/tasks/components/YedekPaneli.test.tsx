// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Task, TaskStore } from "../core.ts";
import type { TaskDeps } from "../use-cases.ts";
import { yedegiYaz } from "../yedek.ts";
import { YEDEK_DOSYA_ADI, YedekPaneli } from "./YedekPaneli.tsx";

const gorev = (id: string): Task => ({ id, title: `t-${id}`, done: false, createdAt: 1 });

function memoryDeps(initial: Task[]) {
  let saved = [...initial];
  const store: TaskStore = {
    load: async () => ({ tasks: saved, quarantine: null }),
    save: async (tasks) => {
      saved = [...tasks];
    },
  };
  const deps: TaskDeps = { store, newId: () => "x", now: () => 1 };
  return { deps, kayitli: () => saved };
}

const dosya = (icerik: string) => new File([icerik], "yedek.json", { type: "application/json" });
const secici = () => screen.getByLabelText("Yedekten içe aktar");

afterEach(cleanup);

describe("YedekPaneli", () => {
  it("dışa aktarır: dosya adı ve içerik indir'e gider", async () => {
    const { deps } = memoryDeps([gorev("1")]);
    const indir = vi.fn();
    render(<YedekPaneli deps={deps} onImported={() => undefined} indir={indir} />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Dışa aktar" }));
    expect(indir).toHaveBeenCalledWith(YEDEK_DOSYA_ADI, yedegiYaz([gorev("1")]));
  });

  it("geçerli dosyayı içe aktarır ve bildirir", async () => {
    const { deps, kayitli } = memoryDeps([gorev("eski")]);
    const onImported = vi.fn();
    render(<YedekPaneli deps={deps} onImported={onImported} />);
    await userEvent.setup().upload(secici(), dosya(yedegiYaz([gorev("a"), gorev("b")])));
    expect((await screen.findByRole("status")).textContent).toBe("2 görev içe aktarıldı.");
    expect(onImported).toHaveBeenCalledWith([gorev("a"), gorev("b")]);
    expect(kayitli()).toEqual([gorev("a"), gorev("b")]);
  });

  it("bozuk dosyada hata gösterir, eski veri aynen kalır, onImported çağrılmaz", async () => {
    const { deps, kayitli } = memoryDeps([gorev("eski")]);
    const onImported = vi.fn();
    render(<YedekPaneli deps={deps} onImported={onImported} />);
    await userEvent.setup().upload(secici(), dosya("{bozuk"));
    expect((await screen.findByRole("alert")).textContent).toContain("geçerli bir JSON değil");
    expect(onImported).not.toHaveBeenCalled();
    expect(kayitli()).toEqual([gorev("eski")]);
  });
});
