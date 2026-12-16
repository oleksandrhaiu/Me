"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback } from "react";
import type { TodayTask } from "@/lib/today/types";
import { formatShortDay } from "./format";
import { LISTS, tasksOf } from "./lists";
import { useStartFocus } from "./start-focus";
import { TaskRow } from "./task-row";
import { useToday } from "./today-provider";

/** Длиннее этого списки меняются без анимации переезда. */
const MAX_ANIMATED = 60;

export function TaskList() {
  const { state, list, act, selectedId, select } = useToday();
  const startFocus = useStartFocus();
  const { dayDate } = state;
  const tasks = tasksOf(list, state.tasks, dayDate);
  const open = tasks.filter((task) => !task.done);
  const done = tasks.filter((task) => task.done);

  const order = tasks.length > MAX_ANIMATED ? "" : [...open, ...done].map(({ id }) => id).join();

  const toggle = useCallback(
    (task: TodayTask) => act("PATCH", `/api/tasks/${task.id}`, { done: !task.done }),
    [act],
  );

  const row = (task: TodayTask) => (
    <TaskRow
      key={task.id}
      task={task}
      selected={task.id === selectedId}
      order={order}
      onToggle={toggle}
      onSelect={select}
      onFocus={task.day === dayDate && !task.done ? startFocus : null}
    />
  );
  const heading = (key: string, text: string) => (
    <motion.li
      key={key}
      layout={order ? "position" : false}
      layoutDependency={order}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="px-3.5 pt-4 pb-1 text-sm font-bold text-muted first-letter:uppercase"
    >
      {text}
    </motion.li>
  );

  return (
    <section aria-label="Задачи">
      {tasks.length === 0 && (
        <p className="px-3.5 py-6 text-center text-muted">
          {LISTS.find(({ key }) => key === list)?.empty}
        </p>
      )}
      <ul key={list}>
        <AnimatePresence initial={false}>
          {open.flatMap((task, index) =>
            list === "upcoming" && task.day !== open[index - 1]?.day
              ? [heading(`day-${task.day}`, formatShortDay(task.day, dayDate)), row(task)]
              : [row(task)],
          )}
          {done.length > 0 && heading("done", `Выполнено · ${done.length}`)}
          {done.map(row)}
        </AnimatePresence>
      </ul>
    </section>
  );
}
