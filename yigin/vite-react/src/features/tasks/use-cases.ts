import type { Result } from "../../shared/result.ts";
import { err, ok } from "../../shared/result.ts";
import { type AddTaskError, addTask, type Task, type TaskStore, toggleTask } from "./core.ts";

export interface TaskDeps {
  store: TaskStore;
  newId: () => string;
  now: () => number;
}

export function loadTasks(deps: TaskDeps): Promise<Task[]> {
  return deps.store.load();
}

export async function addTaskUseCase(
  deps: TaskDeps,
  title: string,
): Promise<Result<Task[], AddTaskError>> {
  const current = await deps.store.load();
  const result = addTask(current, { title, id: deps.newId(), now: deps.now() });
  if (!result.ok) return err(result.error);
  await deps.store.save(result.value);
  return ok(result.value);
}

export async function toggleTaskUseCase(deps: TaskDeps, id: string): Promise<Task[]> {
  const next = toggleTask(await deps.store.load(), id);
  await deps.store.save(next);
  return next;
}
