import { type Task, TaskListSchema, type TaskStore } from "./core.ts";

export const STORAGE_KEY = "sablon.tasks.v1";

/** localStorage adaptörü. Okunan her şey zod ile ayrıştırılır; bozuk veri boş liste sayılır. */
export function createLocalStorageTaskStore(
  storage: Pick<Storage, "getItem" | "setItem">,
): TaskStore {
  return {
    async load(): Promise<Task[]> {
      const raw = storage.getItem(STORAGE_KEY);
      if (raw === null) return [];
      try {
        const parsed = TaskListSchema.safeParse(JSON.parse(raw));
        return parsed.success ? parsed.data : [];
      } catch {
        return [];
      }
    },
    async save(tasks: readonly Task[]): Promise<void> {
      storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    },
  };
}
