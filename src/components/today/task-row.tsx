"use client";

import { t } from "@/lib/i18n";
import { motion } from "motion/react";
import { memo } from "react";
import { Icon, ICONS } from "@/components/icon";
import type { Point } from "@/components/popover";
import type { Priority } from "@/lib/rules/tasks";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyMark } from "./difficulty";
import type { useGrab } from "./drag";
import { formatDuration } from "./format";
import { ListMark } from "./list-mark";
import type { ListColor } from "@/lib/rules/list-color";

/** Cmd или Ctrl добавляет дело к выбранным, Shift — все дела до него. */
const how = (event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }) =>
  event.metaKey || event.ctrlKey
    ? ("add" as const)
    : event.shiftKey
      ? ("range" as const)
      : undefined;

const ACTION = "grid size-8 place-items-center rounded-lg transition-colors hover:bg-white/10";

/** Приоритет виден только цветом кружка, как в Todoist: без флажков в строке. */
export const PRIORITY_CHECK: Record<Priority, string | undefined> = {
  3: "border-danger bg-danger/10 group-hover/check:bg-danger/25",
  2: "border-amber bg-amber/10 group-hover/check:bg-amber/25",
  1: "border-primary bg-primary/10 group-hover/check:bg-primary/25",
  0: undefined,
};

/** Срок: просроченный красный, сегодняшний зелёный, остальные тихие. */
const WHEN_TONE = { late: "text-danger", today: "text-success", plain: "" } as const;
export type When = { text: string; tone: keyof typeof WHEN_TONE };
/** Где ещё лежит дело: список со своим значком или главное дело. */
/** Место в ветке подзадач: parent — у главного дела, mid и last — у подзадач. */
export type Branch = "parent" | "mid" | "last" | null;

export type Place = { title: string; color: ListColor | null; parent?: boolean };

/**
 * Строка перерисовывается, только когда поменялось само дело или порядок списка.
 * order пустой у длинных списков: переезд сотен строк заметно тормозит телефон.
 */
export const TaskRow = memo(function TaskRow({
  task,
  nested,
  branch = null,
  when,
  place,
  subtasks,
  selected,
  picked = false,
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
  branch?: Branch;
  /** Срок, если его стоит показать: в «Сегодня» сегодняшняя дата не пишется. */
  when: When | null;
  /** Где ещё лежит дело. Справа во второй строке, как проект в Todoist. */
  place: Place | null;
  /** Счёт подзадач, например «1/3». */
  subtasks: string | null;
  selected: boolean;
  /** Выбрано вместе с другими делами. */
  picked?: boolean;
  order: string;
  onToggle: (task: TodayTask) => void;
  /** add — с Cmd или Ctrl, range — с Shift: выбрать несколько дел. */
  onSelect: (id: string, how?: "add" | "range") => void;
  onMenu: (id: string, at: Point) => void;
  onFocus: ((id: string) => void) | null;
  onGrab: ReturnType<typeof useGrab>;
}) {
  const time = task.time && task.day ? task.time : null;
  const tagged = task.tags.length > 0;
  // Вторая строка, как в Todoist: срок, повтор, подзадачи, метки, а справа список. Пусто — строки нет.
  const meta =
    when ||
    time ||
    task.repeat ||
    subtasks ||
    task.note ||
    tagged ||
    task.focusMinutes > 0 ||
    place;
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
      data-selected={selected || picked || undefined}
      className={`row-line group flex items-start rounded-control transition-colors duration-150 ${
        nested ? "ml-8" : ""
      } ${selected || picked ? "bg-primary/15" : "hover:bg-white/5"}`}
    >
      {/* Ветка подзадач тонкими линиями, как дерево: от кружка главного дела к кружкам подзадач. */}
      {branch === "parent" && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-9 bottom-0 left-6 w-px bg-white/12"
        />
      )}
      {branch === "mid" && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -left-2 w-px bg-white/12"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute top-4.5 -left-2 h-px w-3.5 bg-white/12"
          />
        </>
      )}
      {branch === "last" && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-0 -left-2 h-4.5 w-3.5 rounded-bl-lg border-b border-l border-white/12"
        />
      )}
      <button
        type="button"
        role="checkbox"
        aria-checked={task.done}
        aria-label={task.title}
        onClick={() => onToggle(task)}
        className={`group/check grid shrink-0 place-items-center active:scale-90 ${nested ? "h-9 w-10 pointer-coarse:h-11" : "h-12 w-12"}`}
      >
        <Check done={task.done} round small={nested} tone={PRIORITY_CHECK[task.priority]} />
      </button>
      <button
        type="button"
        aria-pressed={selected}
        onClick={(event) => onSelect(task.id, how(event))}
        className={`flex min-w-0 flex-1 flex-col gap-1.5 self-stretch rounded-control pr-3 text-left select-none ${onFocus ? "pointer-fine:pr-7" : ""} ${
          nested ? "py-2 text-base" : "py-3"
        }`}
      >
        {/* Название переносится, но не длиннее трёх строк: целиком оно в карточке дела. */}
        <span
          title={task.title}
          className="line-clamp-3 min-w-0 leading-6 [overflow-wrap:anywhere]"
        >
          {/* Линия на строчном span: так зачёркнута каждая строка, а не одна посередине. */}
          <span data-done={task.done} className="strike">
            {task.title}
          </span>
        </span>
        {meta && (
          <span className="flex min-w-0 items-center gap-3 text-xs leading-4 text-muted">
            {(when || time) && (
              <span
                title={when?.tone === "late" ? t("Просрочено") : undefined}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap ${when ? WHEN_TONE[when.tone] : ""}`}
              >
                <Icon path={ICONS.calendar} className="size-3.5" />
                {[when?.text, time].filter(Boolean).join(" ")}
                {task.remind != null && time && (
                  <span title={t("Напомнить")}>
                    <Icon path={ICONS.bell} className="size-3" />
                    <span className="sr-only">{t("Напомнить")}</span>
                  </span>
                )}
                {task.repeat && (
                  <span title={t("Повторяется")}>
                    <Icon path={ICONS.repeat} className="size-3.5" />
                    <span className="sr-only">{t("Повторяется")}</span>
                  </span>
                )}
              </span>
            )}
            {task.repeat && !when && !time && (
              <span title={t("Повторяется")} className="flex shrink-0 items-center">
                <Icon path={ICONS.repeat} className="size-3.5" />
                <span className="sr-only">{t("Повторяется")}</span>
              </span>
            )}
            {subtasks && (
              <span
                title={t("Подзадачи")}
                className="flex shrink-0 items-center gap-1 tabular-nums"
              >
                <Icon path={ICONS.subtask} className="size-3.5" />
                {subtasks}
              </span>
            )}
            {task.note && (
              <span title={t("Есть заметка")} className="flex shrink-0 items-center">
                <Icon path={ICONS.note} className="size-3.5" />
                <span className="sr-only">{t("Есть заметка")}</span>
              </span>
            )}
            {task.focusMinutes > 0 && (
              <span title={t("Время в фокусе")} className="shrink-0 whitespace-nowrap tabular-nums">
                {formatDuration(task.focusMinutes)}
              </span>
            )}
            {tagged && (
              <span className="min-w-0 truncate">
                {task.tags.map((tag) => `#${tag}`).join(" ")}
              </span>
            )}
            {/* Где лежит дело — справа внизу, как проект в Todoist. */}
            {place && (
              <span
                title={place.title}
                // Правый край — под кружком очков: строка заходит в его колонку (pr-3.5 + 7 = 2.5rem),
                // а на компьютере ещё и в запас под две кнопки, которые всплывают под мышью.
                className={`-mr-10 ml-auto flex max-w-[45%] min-w-0 shrink items-center gap-1.5 ${onFocus ? "pointer-fine:-mr-14" : ""}`}
              >
                <span className="truncate">{place.title}</span>
                {place.parent ? (
                  <Icon path={ICONS.parent} className="size-3.5 shrink-0" />
                ) : (
                  <ListMark color={place.color} className="size-3.5" />
                )}
              </span>
            )}
          </span>
        )}
      </button>
      {/* Справа очки: по центру, если второй строки нет, иначе вровень с первой. Под мышью на их месте кнопки. */}
      <span
        onClick={(event) => onSelect(task.id, how(event))}
        // Нет второй строки — кружок очков по центру строки, иначе вверху, над подписью.
        className={`flex shrink-0 cursor-pointer pr-3.5 select-none ${
          !meta ? "self-center" : nested ? "pt-1.5" : "pt-2"
        }`}
      >
        <span className="transition-opacity duration-150 pointer-fine:group-hover:opacity-0 pointer-fine:group-focus-within:opacity-0">
          <DifficultyMark difficulty={task.difficulty} done={task.done} small={nested} />
        </span>
      </span>
      {/* Кнопки — на уровне первой строки названия: ниже, во второй строке, стоит список. */}
      <span
        className={`pointer-events-none absolute right-1 ${nested ? "top-1" : "top-2"} flex items-center opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 pointer-coarse:hidden`}
      >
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
