"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { MAX_SLOTS } from "@/lib/rules/gate";
import { withTask } from "@/lib/rules/optimistic";
import type { TodayTask } from "@/lib/today/types";
import { formatTime } from "./format";
import { TaskRow } from "./task-row";
import { useToday } from "./today-provider";

export function TaskList({
  selectedId,
  onSelect,
  onNoteNeeded,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNoteNeeded: (id: string) => void;
}) {
  const { state, act } = useToday();
  const [important, setImportant] = useState(false);
  const { items, canEdit, locksAt } = state.tasks;
  const open = items.filter((task) => !task.done);
  const done = items.filter((task) => task.done);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("title")).trim();
    if (!title) return;
    const id = crypto.randomUUID();
    act(
      "POST",
      "/api/tasks",
      { id, title, isImportant: important },
      withTask(id, title, important),
    );
    form.reset();
    setImportant(false);
  }

  function toggle(task: TodayTask) {
    // Важную задачу нельзя закрыть без заметки, поэтому сначала открываем поле.
    if (!task.done && task.isImportant && !task.note) return onNoteNeeded(task.id);
    act("PATCH", `/api/tasks/${task.id}`, { done: !task.done });
  }

  const row = (task: TodayTask) => (
    <TaskRow
      key={task.id}
      task={task}
      selected={task.id === selectedId}
      onToggle={() => toggle(task)}
      onSelect={() => onSelect(task.id)}
    />
  );

  return (
    <section aria-label="Задачи" className="flex flex-col gap-3">
      <AnimatePresence initial={false}>
        {canEdit && items.length < MAX_SLOTS && (
          <motion.form
            key="add"
            onSubmit={add}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="relative"
          >
            <input
              name="title"
              aria-label="Новая задача"
              placeholder="+ Добавить задачу"
              maxLength={200}
              autoComplete="off"
              enterKeyHint="done"
              className="field bg-white/5 py-3 pr-28"
            />
            <button
              type="button"
              aria-pressed={important}
              onClick={() => setImportant(!important)}
              className={`absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                important ? "bg-primary/20 text-primary" : "text-muted hover:text-foreground"
              }`}
            >
              Важная
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      <ul>
        <AnimatePresence initial={false}>
          {open.map(row)}
          {done.length > 0 && (
            <motion.li
              key="done"
              layout="position"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-3.5 pt-4 pb-1 text-sm font-bold text-muted"
            >
              Выполнено · {done.length}
            </motion.li>
          )}
          {done.map(row)}
        </AnimatePresence>
      </ul>

      <p className="px-3.5 text-sm text-muted">
        {canEdit
          ? `Список зафиксируется в ${formatTime(locksAt, state.timeZone)}`
          : "Список на сегодня зафиксирован"}
        {state.mode === "weekend" && ". В выходной задачи необязательны"}
      </p>
    </section>
  );
}
