"use client";

import { motion } from "motion/react";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyMark } from "./difficulty";
import { formatDuration } from "./format";

export function TaskRow({
  task,
  selected,
  onToggle,
  onSelect,
}: {
  task: TodayTask;
  selected: boolean;
  onToggle: () => void;
  onSelect: () => void;
}) {
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
      className={`flex items-center rounded-control transition-colors duration-150 ${
        selected ? "bg-primary/15" : "hover:bg-white/5"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.title}
        onClick={onToggle}
        className="group/check grid size-12 shrink-0 place-items-center active:scale-90"
      >
        <Check done={task.done} accent={task.difficulty === "hard"} />
      </button>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-control py-3 pr-4 text-left"
      >
        <span className="min-w-0 flex-1">
          <span data-done={task.done} className="strike break-words">
            {task.title}
          </span>
          {task.note && (
            <span className="mt-0.5 block truncate text-sm text-muted">{task.note}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2 text-xs font-bold">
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
          <DifficultyMark difficulty={task.difficulty} />
        </span>
      </button>
    </motion.li>
  );
}
