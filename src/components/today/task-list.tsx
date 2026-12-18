"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, type ReactNode } from "react";
import type { Point } from "@/components/popover";
import type { TodayTask } from "@/lib/today/types";
import { useGrab } from "./drag";
import { formatShortDay } from "./format";
import { doneLast, listInfo, nest, tasksOf } from "./lists";
import { SectionHead, useSection } from "./section-head";
import { useStartFocus } from "./start-focus";
import { TaskRow } from "./task-row";
import { useToday } from "./today-provider";

/** Длиннее этого списки меняются без анимации переезда. */
const MAX_ANIMATED = 60;

export function TaskList({
  onMenu,
  children,
}: {
  onMenu: (id: string, at: Point) => void;
  /** Стоит между открытыми и выполненными делами. */
  children?: ReactNode;
}) {
  const { state, list, act, selectedId, select } = useToday();
  const startFocus = useStartFocus();
  const grab = useGrab();
  const { dayDate } = state;
  const [openClosed, toggleOpen] = useSection("tasks");
  const [doneClosed, toggleDone] = useSection("done");
  const tasks = tasksOf(list, state.tasks, dayDate);
  // Сегодня сделанное остаётся внизу списка, перечёркнутое. Завтра его здесь уже нет, оно в «Выполненных».
  const keepDone = list === "today";
  const open = nest(
    keepDone ? doneLast(tasks) : tasks.filter((task) => !task.done),
    list === "upcoming",
  );
  const done = keepDone ? [] : tasks.filter((task) => task.done);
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
      !list.startsWith("list:") &&
        !nested &&
        state.lists.find(({ id }) => id === task.listId)?.title,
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
      className="px-3.5 pt-5 pb-1 font-bold first-letter:uppercase"
    >
      {text}
    </motion.li>
  );

  const titled = list === "today" && open.length > 0;
  return (
    <>
      <section aria-label={t("Задачи")}>
        {tasks.length === 0 && (
          <p className="px-3.5 py-6 text-center text-muted">{listInfo(list, state.lists).empty}</p>
        )}
        {titled && (
          <SectionHead
            title={t("Дела")}
            count={open.filter(({ task }) => !task.done).length}
            closed={openClosed}
            onToggle={toggleOpen}
          >
            {!openClosed && <span className="text-xs text-muted">{t("очки")}</span>}
          </SectionHead>
        )}
        {!(titled && openClosed) && (
          <ul key={list}>
            <AnimatePresence initial={false}>
              {open.flatMap(({ task, nested }, index) =>
                list === "upcoming" && task.day !== open[index - 1]?.task.day
                  ? [
                      heading(`day-${task.day}`, formatShortDay(task.day, dayDate)),
                      row(task, nested),
                    ]
                  : [row(task, nested)],
              )}
            </AnimatePresence>
          </ul>
        )}
      </section>
      {children}
      {done.length > 0 && (
        <section aria-label={t("Выполнено")}>
          <SectionHead
            title={t("Выполнено")}
            count={done.length}
            closed={doneClosed}
            onToggle={toggleDone}
          />
          {!doneClosed && (
            <ul key={list}>
              <AnimatePresence initial={false}>{done.map((task) => row(task))}</AnimatePresence>
            </ul>
          )}
        </section>
      )}
    </>
  );
}
