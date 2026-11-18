import { useMemo } from "react";
import { TasksPage } from "../features/tasks/components/TasksPage.tsx";
import { TaskFilterSchema } from "../features/tasks/core.ts";
import { t } from "../shared/i18n.ts";
import { readParam } from "../shared/url-params.ts";
import { composeTaskDeps } from "./compose.ts";

export function App() {
  const deps = useMemo(composeTaskDeps, []);
  const filter = readParam(window.location.search, "filter", TaskFilterSchema) ?? "all";
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">{t("app.title")}</h1>
      <TasksPage deps={deps} filter={filter} />
    </main>
  );
}
