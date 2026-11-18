import type { Result } from "../../shared/result.ts";
import { err, ok } from "../../shared/result.ts";
import {
  type AddTaskError,
  addTask,
  type LoadResult,
  type Task,
  type TaskStore,
  toggleTask,
  type YedekHatasi,
} from "./core.ts";
import { yedegiOku, yedegiYaz } from "./yedek.ts";

export interface TaskDeps {
  store: TaskStore;
  newId: () => string;
  now: () => number;
}

export function loadTasks(deps: TaskDeps): Promise<LoadResult> {
  return deps.store.load();
}

export async function addTaskUseCase(
  deps: TaskDeps,
  title: string,
): Promise<Result<Task[], AddTaskError>> {
  const { tasks: current } = await deps.store.load();
  const result = addTask(current, { title, id: deps.newId(), now: deps.now() });
  if (!result.ok) return err(result.error);
  await deps.store.save(result.value);
  return ok(result.value);
}

export async function toggleTaskUseCase(deps: TaskDeps, id: string): Promise<Task[]> {
  const { tasks } = await deps.store.load();
  const next = toggleTask(tasks, id);
  await deps.store.save(next);
  return next;
}

export async function exportUseCase(deps: TaskDeps): Promise<string> {
  const { tasks } = await deps.store.load();
  return yedegiYaz(tasks);
}

/** Atomik: önce ayrıştır, doğrula, göç et; hata varsa depoya hiç yazılmaz, eski veri aynen kalır. */
export async function importUseCase(
  deps: TaskDeps,
  metin: string,
): Promise<Result<Task[], YedekHatasi>> {
  const sonuc = yedegiOku(metin);
  if (!sonuc.ok) return sonuc;
  await deps.store.save(sonuc.value);
  return sonuc;
}
