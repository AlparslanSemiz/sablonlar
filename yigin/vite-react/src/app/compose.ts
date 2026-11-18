import { createLocalStorageTaskStore } from "../features/tasks/local-storage-store.ts";
import type { TaskDeps } from "../features/tasks/use-cases.ts";
import { newId } from "../shared/ids.ts";

/** Bağlama noktası (kural 8): adaptörler yalnız burada çekirdeğe bağlanır. */
export function composeTaskDeps(): TaskDeps {
  return { store: createLocalStorageTaskStore(localStorage, Date.now), newId, now: Date.now };
}
