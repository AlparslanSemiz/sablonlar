// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { Task, TaskStore } from "../core.ts";
import type { TaskDeps } from "../use-cases.ts";
import { TasksPage } from "./TasksPage.tsx";

function memoryDeps(): TaskDeps {
  let saved: Task[] = [];
  const store: TaskStore = {
    load: async () => ({ tasks: saved, quarantine: null }),
    save: async (tasks) => {
      saved = [...tasks];
    },
  };
  let n = 0;
  return { store, newId: () => `id-${++n}`, now: () => 1 };
}

afterEach(cleanup);

describe("TasksPage", () => {
  it("görev ekler ve tamamlar", async () => {
    const user = userEvent.setup();
    render(<TasksPage deps={memoryDeps()} filter="all" />);

    await user.type(screen.getByLabelText("Yeni görev"), "süt al");
    await user.click(screen.getByRole("button", { name: "Ekle" }));

    const box = await screen.findByRole("checkbox", { name: "süt al" });
    expect((box as HTMLInputElement).checked).toBe(false);
    await user.click(box);
    expect((screen.getByRole("checkbox", { name: "süt al" }) as HTMLInputElement).checked).toBe(
      true,
    );
  });

  it("boş başlıkta hata gösterir", async () => {
    const user = userEvent.setup();
    render(<TasksPage deps={memoryDeps()} filter="all" />);
    await user.click(screen.getByRole("button", { name: "Ekle" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Başlık boş olamaz.");
  });

  it("karantinaya alınan veriyi kullanıcıya bildirir", async () => {
    const deps = memoryDeps();
    deps.store.load = async () => ({
      tasks: [],
      quarantine: { key: "x.tasks.v1.karantina.5", reason: "bozuk-json" },
    });
    render(<TasksPage deps={deps} filter="all" />);
    const uyari = (await screen.findByRole("alert")).textContent ?? "";
    expect(uyari).toContain("x.tasks.v1.karantina.5");
    expect(uyari).toContain("bozuk JSON");
  });

  it("okuma hatasında uyarır", async () => {
    const deps = memoryDeps();
    deps.store.load = async () => {
      throw new Error("kota");
    };
    render(<TasksPage deps={deps} filter="all" />);
    expect((await screen.findByRole("alert")).textContent).toContain("okunamadı");
  });
});
