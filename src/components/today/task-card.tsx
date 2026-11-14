"use client";

import { useState, type FormEvent } from "react";
import type { TodayTask } from "@/lib/today/types";
import type { Send } from "./today-provider";

const FIELD =
  "w-full rounded-control border border-white/10 bg-background/60 px-4 py-3 outline-none focus-visible:border-primary";
const ACTION = "rounded-control bg-white/5 px-4 py-2 text-sm font-bold disabled:opacity-60";

export function TaskCard({
  task,
  canEdit,
  pending,
  send,
}: {
  task: TodayTask;
  canEdit: boolean;
  pending: boolean;
  send: Send;
}) {
  const [expanded, setExpanded] = useState(false);
  const path = `/api/tasks/${task.id}`;

  function toggle() {
    // Важную задачу нельзя закрыть без заметки, поэтому сначала открываем поле.
    if (!task.done && task.isImportant && !task.note) return setExpanded(true);
    void send("PATCH", path, { done: !task.done });
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get("note");
    const done = task.done || task.isImportant;
    if (await send("PATCH", path, { note, done })) setExpanded(false);
  }

  function keep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send("PATCH", path, { keepReason: new FormData(event.currentTarget).get("reason") });
  }

  return (
    <li className="card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={task.done}
          aria-label={task.title}
          disabled={pending}
          onClick={toggle}
          className={`grid size-8 shrink-0 place-items-center rounded-xl border-2 font-bold transition active:scale-90 ${
            task.done ? "border-success bg-success text-background" : "border-white/20"
          }`}
        >
          {task.done && "✓"}
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="min-w-0 flex-1 pt-1 text-left"
        >
          <span className={`font-semibold break-words ${task.done ? "text-muted line-through" : ""}`}>
            {task.title}
          </span>
          {(task.isImportant || task.carryCount > 0) && (
            <span className="mt-1 flex flex-wrap gap-x-3 text-xs font-bold">
              {task.isImportant && <span className="text-primary">Важная</span>}
              {task.carryCount > 0 && (
                <span className="text-glow">Перенесена ×{task.carryCount}</span>
              )}
            </span>
          )}
          {!expanded && task.note && (
            <span className="mt-1 block text-sm break-words text-muted">{task.note}</span>
          )}
        </button>
      </div>

      {expanded && (
        <form onSubmit={saveNote} className="flex flex-col gap-3">
          <textarea
            name="note"
            aria-label="Что сделано"
            placeholder="Что сделано"
            rows={3}
            maxLength={2000}
            autoFocus
            required={task.isImportant}
            defaultValue={task.note ?? ""}
            className={FIELD}
          />
          <div className="flex justify-between gap-3">
            <button type="submit" disabled={pending} className={ACTION}>
              {task.isImportant && !task.done ? "Закрыть задачу" : "Сохранить"}
            </button>
            {canEdit && (
              <button
                type="button"
                disabled={pending}
                onClick={() => send("DELETE", path)}
                className={`${ACTION} text-danger`}
              >
                Удалить
              </button>
            )}
          </div>
        </form>
      )}

      {task.needsDecision && (
        <form onSubmit={keep} className="flex flex-col gap-3 border-t border-white/10 pt-3">
          <p className="text-sm text-muted">
            Эта задача переезжает уже {task.carryCount}-й раз.{" "}
            {canEdit
              ? "Разбей её на части, удали или напиши, почему оставляешь."
              : "Напиши, почему оставляешь, или завтра до фиксации списка разбей её или удали."}
          </p>
          <input
            name="reason"
            aria-label="Почему оставляю"
            placeholder="Почему оставляю"
            maxLength={500}
            required
            className={FIELD}
          />
          <button type="submit" disabled={pending} className={`${ACTION} self-start`}>
            Оставить
          </button>
        </form>
      )}
      {task.keepReason && !task.done && (
        <p className="text-sm break-words text-muted">Оставлена: {task.keepReason}</p>
      )}
    </li>
  );
}
