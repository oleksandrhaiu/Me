"use client";

import { motion } from "motion/react";
import { memo } from "react";
import { Icon, ICONS } from "@/components/icon";
import type { Point } from "@/components/popover";
import { REWARD } from "@/lib/rules/points";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyMark } from "./difficulty";
import { formatDuration } from "./format";
import { Flag } from "./task-menus";

/**
 * Строка перерисовывается, только когда поменялось само дело или порядок списка.
 * order пустой у длинных списков: переезд сотен строк заметно тормозит телефон.
 */
export const TaskRow = memo(function TaskRow({
  task,
  nested,
  details,
  subtasks,
  selected,
  order,
  onToggle,
  onSelect,
  onMenu,
  onFocus,
}: {
  task: TodayTask;
  /** Подзадача под своим главным делом. */
  nested: boolean;
  details: string;
  /** Счёт подзадач, например «1/3». */
  subtasks: string | null;
  selected: boolean;
  order: string;
  onToggle: (task: TodayTask) => void;
  onSelect: (id: string) => void;
  onMenu: (id: string, at: Point) => void;
  onFocus: ((id: string) => void) | null;
}) {
  return (
    <motion.li
      layout={order ? "position" : false}
      layoutDependency={order}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(task.id, { x: event.clientX, y: event.clientY });
      }}
      className={`group flex items-center rounded-control transition-colors duration-150 ${nested ? "ml-8" : ""} ${
        selected ? "bg-primary/15" : "hover:bg-white/5"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.title}
        onClick={() => onToggle(task)}
        className="group/check grid size-12 shrink-0 place-items-center active:scale-90"
      >
        <Check done={task.done} />
      </button>
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(task.id)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-control py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span data-done={task.done} className="strike break-words">
            {task.title}
          </span>
          {(details || task.tags.length > 0) && (
            <span className="mt-0.5 flex gap-2 text-sm text-muted">
              {details && <span className="truncate">{details}</span>}
              {task.tags.length > 0 && (
                <span className="max-w-1/2 shrink-0 truncate text-primary">
                  {task.tags.map((tag) => `#${tag}`).join(" ")}
                </span>
              )}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2.5 pr-3 text-xs font-bold">
          {task.pinned && (
            <span title="Закреплено" className="text-primary">
              <Icon path={ICONS.pin} />
              <span className="sr-only">Закреплено</span>
            </span>
          )}
          {subtasks && (
            <span title="Подзадачи" className="flex items-center gap-1 font-mono text-muted tabular-nums">
              <Icon path={ICONS.subtask} className="size-3.5" />
              {subtasks}
            </span>
          )}
          {task.needsDecision && <span className="text-danger">Что с ним?</span>}
          {task.carryCount > 0 && (
            <span title="Сколько раз перенесена" className="text-glow">
              ↻ {task.carryCount}
            </span>
          )}
          {task.focusMinutes > 0 && (
            <span title="Время в фокусе" className="font-mono text-muted tabular-nums max-md:hidden">
              {formatDuration(task.focusMinutes)}
            </span>
          )}
          {task.priority > 0 && <Flag priority={task.priority} />}
          <DifficultyMark difficulty={task.difficulty} />
          <span
            title="Очки за завершение"
            className={`w-7 text-right font-mono tabular-nums transition-colors ${task.done ? "text-success" : "text-muted"}`}
          >
            +{REWARD[task.difficulty].bonus}
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Действия: ${task.title}`}
        title="Действия"
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          onMenu(task.id, { x: box.right - 264, y: box.bottom + 4 });
        }}
        className="mr-1 hidden size-9 shrink-0 place-items-center rounded-lg text-muted opacity-0 transition group-hover:opacity-100 hover:bg-white/7 hover:text-foreground focus-visible:opacity-100 md:grid"
      >
        <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
      </button>
      {onFocus && (
        <button
          type="button"
          aria-label={`Начать фокус: ${task.title}`}
          title="Начать фокус"
          onClick={() => onFocus(task.id)}
          className="mr-2 grid size-9 shrink-0 place-items-center rounded-full bg-primary/15 text-primary transition hover:bg-primary/30 active:scale-90"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="currentColor">
            <path d="M4.5 2.6v10.8c0 .5.5.8.9.5l8.2-5.4a.6.6 0 0 0 0-1L5.4 2.1c-.4-.3-.9 0-.9.5Z" />
          </svg>
        </button>
      )}
    </motion.li>
  );
});
