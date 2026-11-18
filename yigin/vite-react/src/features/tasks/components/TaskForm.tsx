import { type FormEvent, useId, useState } from "react";
import { t } from "../../../shared/i18n.ts";
import type { AddTaskError } from "../core.ts";
import { MAX_TITLE_LENGTH } from "../core.ts";

interface Props {
  onSubmit: (title: string) => Promise<AddTaskError | null>;
}

export function TaskForm({ onSubmit }: Props) {
  const inputId = useId();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<AddTaskError | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const failure = await onSubmit(title);
    setError(failure);
    if (failure === null) setTitle("");
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium">
        {t("tasks.new.label")}
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={error !== null}
          className="flex-1 rounded border border-slate-300 px-3 py-2"
        />
        <button type="submit" className="rounded bg-slate-900 px-4 py-2 text-white">
          {t("tasks.new.add")}
        </button>
      </div>
      {error !== null && (
        <p role="alert" className="text-sm text-red-700">
          {t(`tasks.error.${error}`, { max: MAX_TITLE_LENGTH })}
        </p>
      )}
    </form>
  );
}
