"use client";

import { t } from "@/lib/i18n";
import { useState, type FormEvent, type ReactNode } from "react";
import { DurationInput } from "@/components/duration-input";
import { Modal } from "@/components/modal";
import { useAction } from "@/components/today/today-provider";
import { TaskField } from "./task-field";

/** Окно для своего таймера и для записи фокуса или игры: название, время и, если нужно, начало. */
export function EntryDialog({
  title,
  path,
  entry,
  id,
  start,
  hint,
  days,
  day = days?.[0].day,
  taskId,
  field,
  onSaved,
  onClose,
}: {
  title: string;
  path: string;
  entry: { title: string; minutes: number };
  /** Есть у существующей записи: её можно изменить и удалить. */
  id?: string;
  start?: string;
  hint?: string;
  /** Из каких дней выбрать день новой записи. */
  days?: { day: string; label: string }[];
  /** День записи: из него берутся сделанные дела. */
  day?: string;
  /** Связанное дело. undefined — у этой записи дело не выбирают. */
  taskId?: string | null;
  /** Своё поле вместо названия, с именем title. */
  field?: ReactNode;
  onSaved?: () => void;
  onClose: () => void;
}) {
  const { run, pending, error } = useAction();
  const [minutes, setMinutes] = useState<number | null>(entry.minutes);
  const [task, setTask] = useState(taskId);
  const [pickedDay, setPickedDay] = useState(day);

  const done = () => {
    onSaved?.();
    onClose();
  };

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      title: data.get("title"),
      minutes,
      ...(start !== undefined && { start: data.get("start") }),
      ...(days && { day: pickedDay }),
      ...(task !== undefined && { taskId: task }),
    };
    if (await run(id ? "PATCH" : "POST", id ? `${path}/${id}` : path, body)) done();
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={save} className="mt-4 flex flex-col gap-4">
        {field ? (
          field
        ) : task === undefined || !pickedDay ? (
          <input
            name="title"
            aria-label={t("Название")}
            placeholder={t("Название")}
            defaultValue={entry.title}
            maxLength={100}
            autoComplete="off"
            autoFocus
            required
            className="field"
          />
        ) : (
          <TaskField title={entry.title} taskId={task} day={pickedDay} onTask={setTask} />
        )}
        {days && (
          <select
            aria-label={t("День")}
            value={pickedDay}
            onChange={(event) => {
              setPickedDay(event.target.value);
            }}
            className="field"
          >
            {days.map(({ day, label }) => (
              <option key={day} value={day}>
                {label}
              </option>
            ))}
          </select>
        )}
        <div className="flex gap-3">
          {start !== undefined && (
            <label className="flex flex-1 flex-col gap-2 text-sm text-muted">
              {t("Начало")}
              <input
                type="time"
                name="start"
                defaultValue={start}
                required
                className="field tabular-nums text-foreground"
              />
            </label>
          )}
          <label className="flex flex-1 flex-col gap-2 text-sm text-muted">
            {t("Сколько")}
            <DurationInput
              defaultMinutes={entry.minutes}
              onMinutes={setMinutes}
              className="field text-foreground"
            />
          </label>
        </div>
        {hint && <p className="text-sm text-muted">{hint}</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          {id && (
            <button
              type="button"
              disabled={pending}
              onClick={async () => {
                if (await run("DELETE", `${path}/${id}`)) done();
              }}
              className="btn py-3 text-danger"
            >
              {t("Удалить")}
            </button>
          )}
          <button type="submit" disabled={pending} className="btn btn-primary flex-1 py-3">
            {pending ? t("Сохраняем…") : t("Сохранить")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
