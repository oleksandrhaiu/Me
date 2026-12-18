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
  late,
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
  /** Просрочено: с какого дня, красным. */
  late: string | null;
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
      // Новое раскрывается, ушедшее сворачивается: соседи съезжают плавно, а не прыгают.
      initial={{ opacity: 0, height: 0, overflow: "hidden" }}
      animate={{ opacity: 1, height: "auto", transitionEnd: { overflow: "visible" } }}
      exit={{ opacity: 0, height: 0, overflow: "hidden" }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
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
        className={`flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-control pr-3 text-left select-none ${nested ? "py-1.5 text-[0.9375rem]" : "py-3"}`}
      >
        <span data-done={task.done} className="strike min-w-0 flex-initial break-words">
          {task.title}
        </span>
      </button>
      {/* Подписи и очки тоже открывают дело, но стоят на месте. */}
      <span
        onClick={() => onSelect(task.id)}
        // Под мышью подписи плавно отходят влево и освобождают место кнопкам у края.
        className={`flex max-w-[50%] min-w-0 cursor-pointer items-center gap-3 pr-3.5 transition-[padding] duration-200 ease-out select-none ${onFocus ? "pointer-fine:group-hover:pr-21 pointer-fine:group-focus-within:pr-21" : "pointer-fine:group-hover:pr-12 pointer-fine:group-focus-within:pr-12"} ${nested ? "py-1.5" : "py-3"}`}
      >
        <span className="flex min-w-0 items-center gap-2.5 text-xs text-muted">
          {task.needsDecision && <span className="font-bold text-danger">{t("Что с ним?")}</span>}
          {task.carryCount > 0 && (
            <span title={t("Сколько раз перенесена")} className="font-bold text-glow">
              ↻ {task.carryCount}
            </span>
          )}
          {details && <span className="truncate">{details}</span>}
          {task.time && task.day && (
            <span className="flex items-center gap-1 font-mono whitespace-nowrap tabular-nums">
              {task.remind != null && <Icon path={ICONS.bell} className="size-3" />}
              {task.time}
            </span>
          )}
          {task.repeat && (
            <span title={t("Повторяется")}>
              <Icon path={ICONS.repeat} className="size-3.5" />
              <span className="sr-only">{t("Повторяется")}</span>
            </span>
          )}
          {late && (
            <span title={t("Просрочено")} className="font-semibold whitespace-nowrap text-danger">
              {late}
            </span>
          )}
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
      </span>
      {/* Кнопки у правого края поверх свободного места, которое подписи освобождают под мышью. */}
      <span className="pointer-events-none absolute inset-y-0 right-1 flex items-center opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 pointer-coarse:hidden">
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
