"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { DayScore } from "./day-score";
import { formatDay } from "./format";
import { HabitList } from "./habit-list";
import { ListNav } from "./list-nav";
import { LISTS } from "./lists";
import { TaskAdd } from "./task-add";
import { TaskDetail } from "./task-detail";
import { TaskList } from "./task-list";
import { useToday } from "./today-provider";
import { addDays } from "@/lib/rules/time";

export function TodayScreen() {
  const { state, list } = useToday();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = state.tasks.find((task) => task.id === selectedId);
  const { dayDate } = state;
  const defaultDay =
    list === "today" ? dayDate : list === "upcoming" ? addDays(dayDate, 1) : null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="screen-in md:flex md:h-full">
      <div className="min-w-0 flex-1 p-4 md:overflow-y-auto md:p-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <header className="px-3.5 md:px-0">
            <h1 className="text-2xl font-bold">
              {LISTS.find(({ key }) => key === list)?.label}
            </h1>
            <p className="text-sm text-muted first-letter:uppercase">{formatDay(dayDate)}</p>
          </header>
          <div className="md:hidden">
            <ListNav horizontal />
          </div>
          {/* Новый ключ возвращает форме дату выбранного списка. */}
          <TaskAdd key={`${list}-${dayDate}`} defaultDay={defaultDay} />
          {list === "today" && <DayScore />}
          <TaskList
            selectedId={selected?.id ?? null}
            onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
          />
          {list === "today" && <HabitList />}
        </div>
      </div>

      <div className="xl:relative xl:w-88 xl:shrink-0 xl:border-l xl:border-white/5 xl:bg-pane">
        {!selected && (
          <p className="hidden h-full place-items-center p-8 text-center text-sm text-muted xl:grid">
            Выбери дело, чтобы поменять дату, приоритет или написать заметку
          </p>
        )}
        <AnimatePresence mode="popLayout">
          {selected && (
            <TaskDetail key={selected.id} task={selected} onClose={() => setSelectedId(null)} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
