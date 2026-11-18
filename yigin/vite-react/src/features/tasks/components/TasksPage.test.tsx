// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Task, TaskStore } from "../core.ts";
import { createLocalStorageTaskStore, STORAGE_KEY } from "../local-storage-store.ts";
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

beforeEach(() => localStorage.clear());
afterEach(cleanup);

/** Gerçek loadTasks + gerçek localStorage: bozuk veri doğrudan STORAGE_KEY'e yazılır. */
function bozukVeriliDeps(): TaskDeps {
  localStorage.setItem(STORAGE_KEY, "{bozuk json");
  const store = createLocalStorageTaskStore(localStorage, () => 5);
  return { store, newId: () => "id-1", now: () => 5 };
}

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

  it("StrictMode'da (efekt iki kez çalışır) karantina uyarısı görünür kalır", async () => {
    const deps = bozukVeriliDeps();
    render(
      <StrictMode>
        <TasksPage deps={deps} filter="all" />
      </StrictMode>,
    );
    const uyari = (await screen.findByRole("alert")).textContent ?? "";
    expect(uyari).toContain(`${STORAGE_KEY}.karantina.5`);
    // İkinci okuma karantinayı boş bulur; uyarıyı ezmemeli. Tüm efektlerin bitmesini bekle.
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByRole("alert").textContent).toContain("bozuk JSON");
    expect(localStorage.getItem(`${STORAGE_KEY}.karantina.5`)).toBe("{bozuk json");
  });

  it("StrictMode olmadan da karantina uyarısı görünür", async () => {
    const deps = bozukVeriliDeps();
    render(<TasksPage deps={deps} filter="all" />);
    const uyari = (await screen.findByRole("alert")).textContent ?? "";
    expect(uyari).toContain(`${STORAGE_KEY}.karantina.5`);
    expect(uyari).toContain("bozuk JSON");
  });
});
