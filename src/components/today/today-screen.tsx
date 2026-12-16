"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { formatDay } from "./format";
import { HabitList } from "./habit-list";
import { TaskDetail } from "./task-detail";
import { TaskList } from "./task-list";
import { useToday } from "./today-provider";

export function TodayScreen() {
  const { state } = useToday();
  const [selection, setSelection] = useState<{ id: string; focusNote: boolean } | null>(null);
  const { items } = state.tasks;
  const selected = items.find((task) => task.id === selection?.id);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelection(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="screen-in md:flex md:h-full">
      <div className="min-w-0 flex-1 p-4 md:overflow-y-auto md:p-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          <header className="flex items-baseline justify-between gap-4 px-3.5 md:px-0">
            <div>
              <h1 className="text-2xl font-bold">Сегодня</h1>
              <p className="text-sm text-muted first-letter:uppercase">
                {formatDay(state.dayDate)}
              </p>
            </div>
            <p className="font-mono text-sm text-muted tabular-nums">
              {items.filter((task) => task.done).length}/{items.length}
            </p>
          </header>
          <TaskList
            selectedId={selected?.id ?? null}
            onSelect={(id) =>
              setSelection((current) => (current?.id === id ? null : { id, focusNote: false }))
            }
            onNoteNeeded={(id) => setSelection({ id, focusNote: true })}
          />
          <HabitList />
        </div>
      </div>

      <div className="xl:relative xl:w-88 xl:shrink-0 xl:border-l xl:border-white/5 xl:bg-pane">
        {!selected && (
          <p className="hidden h-full place-items-center p-8 text-center text-sm text-muted xl:grid">
            Выбери задачу, чтобы увидеть детали и написать заметку
          </p>
        )}
        <AnimatePresence mode="popLayout">
          {selected && (
            <TaskDetail
              key={selected.id}
              task={selected}
              focusNote={selection?.focusNote ?? false}
              onClose={() => setSelection(null)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
