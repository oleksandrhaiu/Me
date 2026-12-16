"use client";

import { AnimatePresence } from "motion/react";
import { useEffect } from "react";
import { NowCards } from "@/components/shell/now-cards";
import { PhoneLinks } from "@/components/shell/phone-links";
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
  const { state, list, selectedId, select } = useToday();
  const selected = state.tasks.find((task) => task.id === selectedId && !task.archived);
  const { dayDate } = state;
  const defaultDay =
    list === "today" ? dayDate : list === "upcoming" ? addDays(dayDate, 1) : null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return select(null);
      const typing = (event.target as HTMLElement).closest("input, textarea, dialog");
      // N — новое дело. По коду клавиши, чтобы работало и в русской раскладке.
      if (event.code !== "KeyN" || typing || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      document.querySelector<HTMLInputElement>("[name=title]")?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [select]);

  return (
    <div className="md:flex md:h-full">
      <div className="min-w-0 flex-1 pane p-4 md:p-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <header className="relative px-3.5 md:px-0">
            <PhoneLinks tasks />
            <h1 className="text-2xl font-bold">
              {LISTS.find(({ key }) => key === list)?.label}
            </h1>
            <p className="text-sm text-muted first-letter:uppercase">{formatDay(dayDate)}</p>
          </header>
          <div className="flex flex-col gap-4 md:hidden">
            <ListNav horizontal />
            <NowCards />
          </div>
          {/* Новый ключ возвращает форме дату выбранного списка. */}
          <TaskAdd key={`${list}-${dayDate}`} defaultDay={defaultDay} />
          {list === "today" && <DayScore />}
          <TaskList />
          {list === "today" && <HabitList />}
        </div>
      </div>

      <div className="xl:relative xl:w-88 xl:shrink-0 xl:border-l xl:border-white/5 xl:bg-pane">
        {!selected && (
          <p className="hidden h-full place-items-center p-8 text-center text-sm text-muted xl:grid">
            Выбери дело, чтобы открыть детали
          </p>
        )}
        <AnimatePresence mode="popLayout">
          {selected && (
            <TaskDetail key={selected.id} task={selected} onClose={() => select(null)} />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
