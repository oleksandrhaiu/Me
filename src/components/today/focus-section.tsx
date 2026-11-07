"use client";

import { type FormEvent } from "react";
import { MAX_SLOTS } from "@/lib/rules/gate";
import type { TodayState } from "@/lib/today/types";
import { formatTime } from "./format";
import { TaskCard } from "./task-card";
import type { Send } from "./use-today";

export function FocusSection({
  state,
  pending,
  send,
}: {
  state: TodayState;
  pending: boolean;
  send: Send;
}) {
  const { items, canEdit, locksAt } = state.tasks;
  const done = items.filter((task) => task.done).length;

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = { title: data.get("title"), isImportant: data.has("important") };
    if (await send("POST", "/api/tasks", body)) form.reset();
  }

  return (
    <section aria-label="Фокус дня" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4 px-2">
        <h2 className="text-lg font-bold">Фокус дня</h2>
        <p className="font-mono text-sm text-muted tabular-nums">
          {done}/{items.length}
        </p>
      </div>

      <ul className="flex flex-col gap-3">
        {items.map((task) => (
          <TaskCard key={task.id} task={task} canEdit={canEdit} pending={pending} send={send} />
        ))}
      </ul>

      {canEdit && items.length < MAX_SLOTS && (
        <form onSubmit={add} className="card flex flex-col gap-3 p-4">
          <input
            name="title"
            aria-label="Новая задача"
            placeholder="Новая задача"
            maxLength={200}
            autoComplete="off"
            required
            className="w-full rounded-control border border-white/10 bg-background/60 px-4 py-3 outline-none focus-visible:border-primary"
          />
          <div className="flex items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-muted">
              <input type="checkbox" name="important" className="size-5 accent-primary" />
              Важная
            </label>
            <button
              type="submit"
              disabled={pending}
              className="rounded-control bg-primary px-4 py-2 font-bold text-background disabled:opacity-60"
            >
              Добавить
            </button>
          </div>
        </form>
      )}

      <p className="px-2 text-sm text-muted">
        {canEdit
          ? `Список зафиксируется в ${formatTime(locksAt, state.timeZone)}`
          : "Список на сегодня зафиксирован"}
        {state.mode === "weekend" && ". В выходной задачи необязательны"}
      </p>
    </section>
  );
}
