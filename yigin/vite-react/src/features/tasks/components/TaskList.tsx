import { t } from "../../../shared/i18n.ts";
import type { Task } from "../core.ts";

interface Props {
  tasks: readonly Task[];
  onToggle: (id: string) => void;
}

export function TaskList({ tasks, onToggle }: Props) {
  if (tasks.length === 0) return <p className="text-slate-600">{t("tasks.list.empty")}</p>;
  return (
    <ul aria-label={t("tasks.list.label")} className="flex flex-col gap-1">
      {tasks.map((task) => (
        <li key={task.id}>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={task.done} onChange={() => onToggle(task.id)} />
            <span className={task.done ? "text-slate-500 line-through" : ""}>{task.title}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
