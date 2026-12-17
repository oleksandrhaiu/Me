"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback } from "react";
import type { Point } from "@/components/popover";
import { notePreview } from "@/lib/rules/note";
import type { TodayTask } from "@/lib/today/types";
import { useGrab } from "./drag";
import { formatShortDay } from "./format";
import { listInfo, nest, tasksOf } from "./lists";
import { useStartFocus } from "./start-focus";
import { TaskRow } from "./task-row";
import { useToday } from "./today-provider";

/** Длиннее этого списки меняются без анимации переезда. */
const MAX_ANIMATED = 60;

export function TaskList({ onMenu }: { onMenu: (id: string, at: Point) => void }) {
  const { state, list, act, selectedId, select } = useToday();
  const startFocus = useStartFocus();
  const grab = useGrab();
  const { dayDate } = state;
  const tasks = tasksOf(list, state.tasks, dayDate);
  const open = nest(tasks.filter((task) => !task.done), list === "upcoming");
  const done = tasks.filter((task) => task.done);
  // В своём списке и по метке дела на разные дни лежат вместе.
  const mixed = list.startsWith("list:") || list.startsWith("tag:");
  const byId = new Map(state.tasks.map((task) => [task.id, task]));
  const subtasks = Map.groupBy(
    state.tasks.filter((task) => task.parentId && !task.archived),
    (task) => task.parentId,
  );

  const order =
    tasks.length > MAX_ANIMATED
      ? ""
      : [...open.map(({ task }) => task.id), "|", ...done.map(({ id }) => id)].join();

  const toggle = useCallback(
    (task: TodayTask) => act("PATCH", `/api/tasks/${task.id}`, { done: !task.done }),
    [act],
  );

  const row = (task: TodayTask, nested = false) => {
    const parts = subtasks.get(task.id);
    const parent = !nested && task.parentId ? byId.get(task.parentId) : undefined;
    const details = [
      parent && `↳ ${parent.title}`,
      mixed && !nested && task.day !== null && formatShortDay(task.day, dayDate),
      !list.startsWith("list:") && !nested && state.lists.find(({ id }) => id === task.listId)?.title,
      task.note && notePreview(task.note),
    ];
    return (
      <TaskRow
        key={task.id}
        task={task}
        nested={nested}
        details={details.filter(Boolean).join(" · ")}
        subtasks={parts ? `${parts.filter((item) => item.done).length}/${parts.length}` : null}
        selected={task.id === selectedId}
        order={order}
        onToggle={toggle}
        onSelect={select}
        onMenu={onMenu}
        onFocus={task.done ? null : startFocus}
        onGrab={grab}
      />
    );
  };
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
        <p className="px-3.5 py-6 text-center text-muted">{listInfo(list, state.lists).empty}</p>
      )}
      <ul key={list}>
        <AnimatePresence initial={false}>
          {open.flatMap(({ task, nested }, index) =>
            list === "upcoming" && task.day !== open[index - 1]?.task.day
              ? [heading(`day-${task.day}`, formatShortDay(task.day, dayDate)), row(task, nested)]
              : [row(task, nested)],
          )}
          {done.length > 0 && heading("done", `Выполнено · ${done.length}`)}
          {done.map((task) => row(task))}
        </AnimatePresence>
      </ul>
    </section>
  );
}
