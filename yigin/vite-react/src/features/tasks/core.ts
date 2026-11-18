import { z } from "zod";
import { err, ok, type Result } from "../../shared/result.ts";

export const MAX_TITLE_LENGTH = 200;

// Tipin tek kaynağı şema: Task tipi şemadan türetilir, elle ikinci kez yazılmaz.
const TaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(MAX_TITLE_LENGTH),
  done: z.boolean(),
  createdAt: z.number().int().nonnegative(),
});
export type Task = z.infer<typeof TaskSchema>;

export const TaskListSchema = z.array(TaskSchema);

export const TaskFilterSchema = z.enum(["all", "open", "done"]);
export type TaskFilter = z.infer<typeof TaskFilterSchema>;

export type AddTaskError = "empty" | "too-long";

/** Port: çekirdeğin ihtiyaç duyduğu depo. Adaptör (localStorage, IndexedDB, bellek) bunu uygular. */
export interface TaskStore {
  load(): Promise<Task[]>;
  save(tasks: readonly Task[]): Promise<void>;
}

export interface NewTaskInput {
  title: string;
  id: string;
  now: number;
}

export function addTask(tasks: readonly Task[], input: NewTaskInput): Result<Task[], AddTaskError> {
  const title = input.title.trim();
  if (title.length === 0) return err("empty");
  if (title.length > MAX_TITLE_LENGTH) return err("too-long");
  const task: Task = { id: input.id, title, done: false, createdAt: input.now };
  return ok([...tasks, task]);
}

export function toggleTask(tasks: readonly Task[], id: string): Task[] {
  return tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

export function filterTasks(tasks: readonly Task[], filter: TaskFilter): Task[] {
  if (filter === "open") return tasks.filter((task) => !task.done);
  if (filter === "done") return tasks.filter((task) => task.done);
  return [...tasks];
}

export function countOpen(tasks: readonly Task[]): number {
  return tasks.filter((task) => !task.done).length;
}
