import { z } from "zod";
import { err, ok, type Result } from "../../shared/result.ts";

export const MAX_TITLE_LENGTH = 200;

// Sıkı CSP (script-src 'unsafe-eval' içermez) altında zod'un `new Function` yoklaması
// `securitypolicyviolation` üretir. Şemalar kurulmadan ÖNCE kapatılmalı; bu yüzden şemalardan önce
// ve burada durur (yedek.ts core'u import ettiği için ondan önce de çalışır). docs/adr/0008.
z.config({ jitless: true });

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

/** Kayıtlı ya da içe aktarılan verinin okunamama nedenleri (yedek.ts üretir, adaptör bildirir). */
export type YedekHatasi = "bozuk-json" | "yanlis-sema" | "gelecek-surum" | "goc-hatasi";

/** Okunamayan veri silinmez; adaptör onu `key` anahtarına taşır ve bunu bildirir. */
export interface QuarantineNotice {
  key: string;
  reason: YedekHatasi;
}

export interface LoadResult {
  tasks: Task[];
  quarantine: QuarantineNotice | null;
}

/** Port: çekirdeğin ihtiyaç duyduğu depo. Adaptör (localStorage, IndexedDB, bellek) bunu uygular. */
export interface TaskStore {
  load(): Promise<LoadResult>;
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
