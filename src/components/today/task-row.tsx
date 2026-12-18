"use client";

import { t } from "@/lib/i18n";
import { motion } from "motion/react";
import { memo } from "react";
import { Icon, ICONS } from "@/components/icon";
import type { Point } from "@/components/popover";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyMark } from "./difficulty";
import type { useGrab } from "./drag";
import { formatDuration } from "./format";
import { Flag } from "./task-menus";

const ACTION = "grid size-9 place-items-center rounded-lg transition-colors hover:bg-white/10";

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
  onGrab,
}: {
  task: TodayTask;
  /** Подзадача под своим главным делом. */
  nested: boolean;
  /** Где ещё лежит дело: день, список, главное дело. */
  details: string;
  /** Счёт подзадач, например «1/3». */
  subtasks: string | null;
  selected: boolean;
  order: string;
  onToggle: (task: TodayTask) => void;
  onSelect: (id: string) => void;
  onMenu: (id: string, at: Point) => void;
  onFocus: ((id: string) => void) | null;
  onGrab: ReturnType<typeof useGrab>;
}) {
  return (
    <motion.li
      layout={order ? "position" : false}
      layoutDependency={order}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
      onPointerDown={(event) => onGrab(event, { kind: "task", id: task.id, label: task.title })}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(task.id, { x: event.clientX, y: event.clientY });
      }}
      data-nested={nested || undefined}
      data-selected={selected || undefined}
      className={`row-line group flex items-center rounded-control transition-colors duration-150 ${
        nested
          ? "ml-8 before:absolute before:inset-y-1 before:-left-2.5 before:w-0.5 before:rounded-full before:bg-white/12"
          : ""
      } ${selected ? "bg-primary/15" : "hover:bg-white/5"}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.title}
        onClick={() => onToggle(task)}
        className={`group/check grid shrink-0 place-items-center active:scale-90 ${nested ? "h-9 w-10 pointer-coarse:h-11" : "size-12"}`}
      >
        <Check done={task.done} round={nested} small={nested} />
      </button>
      <button
        type="button"
        aria-pressed={selected}
        onClick={() => onSelect(task.id)}
        className={`flex min-w-0 flex-1 items-center gap-3 rounded-control pr-3.5 text-left select-none ${nested ? "py-1.5 text-[0.9375rem]" : "py-3"}`}
      >
        <span data-done={task.done} className="strike min-w-0 flex-initial break-words">
          {task.title}
        </span>
        <span className="ml-auto flex max-w-[45%] shrink-0 items-center gap-2.5 text-xs text-muted">
          {task.needsDecision && <span className="font-bold text-danger">{t("Что с ним?")}</span>}
          {task.carryCount > 0 && (
            <span title={t("Сколько раз перенесена")} className="font-bold text-glow">
              ↻ {task.carryCount}
            </span>
          )}
          {details && <span className="truncate">{details}</span>}
          {task.tags.length > 0 && (
            <span className="truncate text-primary max-md:hidden">
              {task.tags.map((tag) => `#${tag}`).join(" ")}
            </span>
          )}
          {task.note && (
            <span title={t("Есть заметка")} className="max-md:hidden">
              <Icon path={ICONS.note} className="size-3.5" />
              <span className="sr-only">{t("Есть заметка")}</span>
            </span>
          )}
          {subtasks && (
            <span title={t("Подзадачи")} className="flex items-center gap-1 tabular-nums">
              <Icon path={ICONS.subtask} className="size-3.5" />
              {subtasks}
            </span>
          )}
          {task.focusMinutes > 0 && (
            <span
              title={t("Время в фокусе")}
              className="whitespace-nowrap tabular-nums max-md:hidden"
            >
              {formatDuration(task.focusMinutes)}
            </span>
          )}
          {task.pinned && (
            <span title={t("Закреплено")} className="text-primary">
              <Icon path={ICONS.pin} />
              <span className="sr-only">{t("Закреплено")}</span>
            </span>
          )}
          {task.priority > 0 && <Flag priority={task.priority} />}
        </span>
        <DifficultyMark difficulty={task.difficulty} done={task.done} />
      </button>
      {/* Кнопки ложатся поверх подписей и видны только под мышью: список остаётся спокойным. */}
      <span className="absolute right-12 flex rounded-lg bg-raised opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:hidden">
        {onFocus && (
          <button
            type="button"
            aria-label={t("Начать фокус: {0}", task.title)}
            title={t("Начать фокус")}
            onClick={() => onFocus(task.id)}
            className={`${ACTION} text-primary`}
          >
            <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="currentColor">
              <path d="M4.5 2.6v10.8c0 .5.5.8.9.5l8.2-5.4a.6.6 0 0 0 0-1L5.4 2.1c-.4-.3-.9 0-.9.5Z" />
            </svg>
          </button>
        )}
        <button
          type="button"
          aria-label={t("Действия: {0}", task.title)}
          title={t("Действия")}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            onMenu(task.id, { x: box.right - 264, y: box.bottom + 4 });
          }}
          className={`${ACTION} text-muted hover:text-foreground`}
        >
          <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
        </button>
      </span>
    </motion.li>
  );
});
