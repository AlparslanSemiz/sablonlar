import { useEffect, useState } from "react";
import { t } from "../../../shared/i18n.ts";
import { countOpen, filterTasks, type Task, type TaskFilter } from "../core.ts";
import { addTaskUseCase, loadTasks, type TaskDeps, toggleTaskUseCase } from "../use-cases.ts";
import { TaskForm } from "./TaskForm.tsx";
import { TaskList } from "./TaskList.tsx";

interface Props {
  deps: TaskDeps;
  filter: TaskFilter;
}

export function TasksPage({ deps, filter }: Props) {
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    void loadTasks(deps).then(setTasks);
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
      <TaskForm onSubmit={handleAdd} />
      <p aria-live="polite" className="text-sm text-slate-600">
        {t("tasks.open.count", { count: countOpen(tasks) })}
        {" · "}
        {t(`tasks.filter.${filter}`)}
      </p>
      <TaskList tasks={filterTasks(tasks, filter)} onToggle={handleToggle} />
    </section>
  );
}
