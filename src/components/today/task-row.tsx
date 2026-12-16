"use client";

import { motion } from "motion/react";
import { memo } from "react";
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
  selected,
  order,
  onToggle,
  onSelect,
  onFocus,
}: {
  task: TodayTask;
  selected: boolean;
  order: string;
  onToggle: (task: TodayTask) => void;
  onSelect: (id: string) => void;
  onFocus: ((id: string) => void) | null;
}) {
  return (
    <motion.li
      layout={order ? "position" : false}
      layoutDependency={order}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
      className={`group flex items-center rounded-control transition-colors duration-150 ${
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
          {task.note && (
            <span className="mt-0.5 block truncate text-sm text-muted">{task.note}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2.5 pr-3 text-xs font-bold">
          {task.needsDecision && <span className="text-danger">Реши судьбу</span>}
          {task.carryCount > 0 && (
            <span title="Сколько раз перенесена" className="text-glow">
              ↻ {task.carryCount}
            </span>
          )}
          {task.focusMinutes > 0 && (
            <span title="Время в фокусе" className="font-mono text-muted tabular-nums">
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
