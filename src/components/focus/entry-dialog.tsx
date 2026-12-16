"use client";

import { useState, type FormEvent } from "react";
import { DurationInput } from "@/components/duration-input";
import { Modal } from "@/components/modal";
import { useAction } from "@/components/today/today-provider";

/** Окно для своего таймера и для записи фокуса: название, время и, если нужно, начало. */
export function EntryDialog({
  title,
  path,
  entry,
  id,
  start,
  hint,
  onClose,
}: {
  title: string;
  path: string;
  entry: { title: string; minutes: number };
  /** Есть у существующей записи: её можно изменить и удалить. */
  id?: string;
  start?: string;
  hint?: string;
  onClose: () => void;
}) {
  const { run, pending, error } = useAction();
  const [minutes, setMinutes] = useState<number | null>(entry.minutes);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      title: data.get("title"),
      minutes,
      ...(start !== undefined && { start: data.get("start") }),
    };
    if (await run(id ? "PATCH" : "POST", id ? `${path}/${id}` : path, body)) onClose();
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={save} className="mt-4 flex flex-col gap-4">
        <input
          name="title"
          aria-label="Название"
          placeholder="Название"
          defaultValue={entry.title}
          maxLength={100}
          autoComplete="off"
          autoFocus
          required
          className="field"
        />
        <div className="flex gap-3">
          {start !== undefined && (
            <label className="flex flex-1 flex-col gap-1 text-sm text-muted">
              Начало
              <input
                type="time"
                name="start"
                defaultValue={start}
                required
                className="field font-mono text-foreground"
              />
            </label>
          )}
          <label className="flex flex-1 flex-col gap-1 text-sm text-muted">
            Сколько
            <DurationInput
              defaultMinutes={entry.minutes}
              onMinutes={setMinutes}
              className="field font-mono text-foreground"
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
                if (await run("DELETE", `${path}/${id}`)) onClose();
              }}
              className="btn py-3 text-danger"
            >
              Удалить
            </button>
          )}
          <button type="submit" disabled={pending} className="btn btn-primary flex-1 py-3">
            {pending ? "Сохраняем…" : "Сохранить"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
