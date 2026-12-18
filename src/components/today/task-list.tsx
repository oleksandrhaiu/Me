"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, type ReactNode } from "react";
import type { Point } from "@/components/popover";
import type { TodayTask } from "@/lib/today/types";
import { useGrab } from "./drag";
import { formatShortDay } from "./format";
import { listInfo, nest, overdueSince, tasksOf } from "./lists";
import { SectionHead, useSection } from "./section-head";
import { useStartFocus } from "./start-focus";
import { TaskRow } from "./task-row";
import Link from "next/link";
import { useToday, type Toast } from "./today-provider";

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
  const { state, list, act, selectedId, select, showToast, hideToast } = useToday();
  const startFocus = useStartFocus();
  const grab = useGrab();
  const { dayDate } = state;
  const [openClosed, toggleOpen] = useSection("tasks");
  const tasks = tasksOf(list, state.tasks, dayDate);
  // Сделанное уходит вниз, в свёрнутый блок «Выполнено». Его можно скрыть в настройках вкладок.
  const open = nest(
    tasks.filter((task) => !task.done),
    list === "upcoming",
  );
  const showDone = state.sidebar.show.done !== "never";
  // Свежее сделанное сверху.
  const done = showDone
    ? tasks
        .filter((task) => task.done)
        // Без времени — только что отмеченное, оно самое свежее.
        .toSorted((a, b) => (b.doneAt ?? "9").localeCompare(a.doneAt ?? "9"))
    : [];
  const [doneClosed, toggleDone] = useSection("done");
  // В своём списке и по метке дела на разные дни лежат вместе.
  const mixed = list === "all" || list.startsWith("list:") || list.startsWith("tag:");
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
    (task: TodayTask) => {
      act("PATCH", `/api/tasks/${task.id}`, { done: !task.done });
      if (task.done) return;
      const toast: Toast = {
        id: `done-${task.id}`,
        title: t("Сделано"),
        body: task.title,
        undo: () => {
          act("PATCH", `/api/tasks/${task.id}`, { done: false });
          hideToast(toast.id);
        },
      };
      showToast(toast);
    },
    [act, showToast, hideToast],
  );

  const row = (task: TodayTask, nested = false) => {
    const parts = subtasks.get(task.id);
    const parent = !nested && task.parentId ? byId.get(task.parentId) : undefined;
    const late = overdueSince(task, dayDate);
    const details = [
      parent && `↳ ${parent.title}`,
      mixed && !nested && task.day !== null && !late && formatShortDay(task.day, dayDate),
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
        late={late && formatShortDay(late, dayDate)}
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
          >
            <Link
              href="/done"
              className="rounded-md px-2 py-1 text-xs font-semibold text-muted transition-colors hover:bg-white/7 hover:text-foreground"
            >
              {t("Вся история")}
            </Link>
          </SectionHead>
          {!doneClosed && (
            <ul key={list} className="opacity-70">
              <AnimatePresence initial={false}>{done.map((task) => row(task))}</AnimatePresence>
            </ul>
          )}
        </section>
      )}
    </>
  );
}
