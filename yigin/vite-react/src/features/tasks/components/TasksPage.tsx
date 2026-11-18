import { useEffect, useState } from "react";
import { t } from "../../../shared/i18n.ts";
import {
  countOpen,
  filterTasks,
  type QuarantineNotice,
  type Task,
  type TaskFilter,
} from "../core.ts";
import { addTaskUseCase, loadTasks, type TaskDeps, toggleTaskUseCase } from "../use-cases.ts";
import { TaskForm } from "./TaskForm.tsx";
import { TaskList } from "./TaskList.tsx";
import { YedekPaneli } from "./YedekPaneli.tsx";

interface Props {
  deps: TaskDeps;
  filter: TaskFilter;
}

function Uyari({ notice }: { notice: QuarantineNotice }) {
  const reason = t(`tasks.quarantine.reason.${notice.reason}`);
  return (
    <p role="alert" className="rounded border border-amber-600 p-2 text-sm">
      {t("tasks.quarantine.notice", { reason, key: notice.key })}
    </p>
  );
}

export function TasksPage({ deps, filter }: Props) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notice, setNotice] = useState<QuarantineNotice | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    loadTasks(deps)
      .then((loaded) => {
        setTasks(loaded.tasks);
        // StrictMode efekti iki kez çalıştırır: ilk okuma veriyi karantinaya taşır, ikincisi
        // quarantine=null döner. Uyarıyı null ile ezme; yalnız yenisi varsa değiştir.
        setNotice((onceki) => loaded.quarantine ?? onceki);
      })
      .catch(() => setLoadFailed(true));
  }, [deps]);

  async function handleAdd(title: string) {
    const result = await addTaskUseCase(deps, title);
    if (!result.ok) return result.error;
    setTasks(result.value);
    return null;
  }

  async function handleToggle(id: string) {
    setTasks(await toggleTaskUseCase(deps, id));
  }

  return (
    <section className="flex flex-col gap-4">
      {notice !== null && <Uyari notice={notice} />}
      {loadFailed && (
        <p role="alert" className="text-sm text-red-700">
          {t("tasks.error.load")}
        </p>
      )}
      <TaskForm onSubmit={handleAdd} />
      <p aria-live="polite" className="text-sm text-slate-600">
        {t("tasks.open.count", { count: countOpen(tasks) })}
        {" · "}
        {t(`tasks.filter.${filter}`)}
      </p>
      <TaskList tasks={filterTasks(tasks, filter)} onToggle={handleToggle} />
      <YedekPaneli deps={deps} onImported={setTasks} />
    </section>
  );
}
