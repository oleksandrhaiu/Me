"use client";

import { useState, type FormEvent } from "react";
import { withTask } from "@/lib/rules/optimistic";
import type { Difficulty } from "@/lib/rules/points";
import type { Priority } from "@/lib/rules/tasks";
import { DayMenu, DifficultyMenu, PriorityMenu } from "./task-menus";
import { useToday } from "./today-provider";

/** Строка добавления: всегда на месте, Enter сохраняет и сразу можно писать следующее. */
export function TaskAdd({ defaultDay }: { defaultDay: string | null }) {
  const { act } = useToday();
  const [day, setDay] = useState(defaultDay);
  const [priority, setPriority] = useState<Priority>(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("title")).trim();
    if (!title) return;
    const task = { id: crypto.randomUUID(), title, difficulty, priority, day };
    act("POST", "/api/tasks", task, withTask(task));
    form.reset();
    setPriority(0);
    setDifficulty("medium");
    setDay(defaultDay);
  }

  return (
    <form
      onSubmit={add}
      className="rounded-card border border-white/10 bg-white/4 p-2 transition-colors focus-within:border-primary"
    >
      <div className="flex items-center gap-2">
        <input
          name="title"
          aria-label="Новая задача"
          placeholder="+ Добавить задачу"
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          className="min-w-0 flex-1 bg-transparent px-2.5 py-2 outline-none"
        />
        <button type="submit" className="btn btn-primary px-3 py-2 text-sm">
          Добавить
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-1">
        <DayMenu value={day} onChange={setDay} />
        <PriorityMenu value={priority} onChange={setPriority} />
        <DifficultyMenu value={difficulty} onChange={setDifficulty} day={day} />
      </div>
    </form>
  );
}
