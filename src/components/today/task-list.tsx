"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { MAX_SLOTS } from "@/lib/rules/gate";
import { withTask } from "@/lib/rules/optimistic";
import { MAX_HARD_TASKS, type Difficulty } from "@/lib/rules/points";
import type { TodayTask } from "@/lib/today/types";
import { DifficultyPicker } from "./difficulty";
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
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const { items, canEdit, locksAt } = state.tasks;
  const open = items.filter((task) => !task.done);
  const done = items.filter((task) => task.done);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("title")).trim();
    const plan = difficulty === "hard" ? String(data.get("plan")).trim() : null;
    if (!title || plan === "") return;
    const id = crypto.randomUUID();
    act(
      "POST",
      "/api/tasks",
      { id, title, difficulty, ...(plan && { plan }) },
      withTask(id, title, difficulty, plan),
    );
    form.reset();
    setDifficulty("medium");
  }

  function toggle(task: TodayTask) {
    // Сложное дело нельзя закрыть без заметки, поэтому сначала открываем поле.
    if (!task.done && task.isImportant && !task.note) return onNoteNeeded(task.id);
    act("PATCH", `/api/tasks/${task.id}`, { done: !task.done });
  }

  const hardLeft = MAX_HARD_TASKS - items.filter((task) => task.difficulty === "hard").length;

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
            className="card flex flex-col gap-3 overflow-hidden p-3"
          >
            <input
              name="title"
              aria-label="Новая задача"
              placeholder="+ Добавить задачу"
              maxLength={200}
              autoComplete="off"
              enterKeyHint="done"
              className="field py-3"
            />
            {difficulty === "hard" && (
              <input
                name="plan"
                aria-label="План, если застрянешь"
                placeholder="Если застряну, то…"
                maxLength={300}
                autoComplete="off"
                required
                className="field"
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <DifficultyPicker
                label="Сложность"
                value={difficulty}
                onChange={setDifficulty}
                hardDisabled={hardLeft <= 0}
              />
              <button type="submit" className="btn btn-primary py-2 text-sm">
                Добавить
              </button>
            </div>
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
        {state.mode === "weekend" && ". В выходной можно без задач"}
      </p>
    </section>
  );
}
