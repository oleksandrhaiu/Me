"use client";

import { t } from "@/lib/i18n";
import { motion } from "motion/react";
import { memo } from "react";
import { Icon, ICONS } from "@/components/icon";
import { SwipeRow, type SwipeAction } from "@/components/swipe-row";
import type { Point } from "@/components/popover";
import type { Priority } from "@/lib/rules/tasks";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyMark } from "./difficulty";
import type { useGrab } from "./drag";
import { formatDuration } from "./format";
import { ListMark } from "./list-mark";
import { TaskTell } from "./task-tell";
import { TitleText } from "./title-text";
import type { ListColor } from "@/lib/rules/list-color";

/** Cmd или Ctrl добавляет дело к выбранным, Shift — все дела до него. */
const how = (event: {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
}) =>
  event.metaKey || event.ctrlKey
    ? ("add" as const)
    : event.shiftKey
      ? ("range" as const)
      : undefined;

const ACTION =
  "grid size-7 place-items-center rounded-lg transition-colors hover:bg-foreground/10";

/** Приоритет виден только цветом кружка, как в Todoist: без флажков в строке. */
export const PRIORITY_CHECK: Record<Priority, string | undefined> = {
  3: "border-high bg-high/10 group-hover/check:bg-high/25",
  2: "border-mid bg-mid/10 group-hover/check:bg-mid/25",
  1: "border-low bg-low/10 group-hover/check:bg-low/25",
  0: undefined,
};

/** Срок: просроченный и сегодняшний — своим цветом (rules/palette.ts), остальные тихие. */
const WHEN_TONE = {
  late: "text-late",
  today: "text-today",
  plain: "",
} as const;
export type When = { text: string; tone: keyof typeof WHEN_TONE };
/** Где ещё лежит дело: список со своим значком или главное дело. */
export type Place = {
  title: string;
  color: ListColor | null;
  parent?: boolean;
};

/**
 * Строка перерисовывается, только когда поменялось само дело или порядок списка.
 * order пустой у длинных списков: переезд сотен строк заметно тормозит телефон.
 */
export const TaskRow = memo(function TaskRow({
  task,
  nested,
  when,
  place,
  subtasks,
  selected,
  picked = false,
  order,
  tell,
  onToggle,
  onSelect,
  onMenu,
  onFocus,
  onGrab,
  later,
  onLater,
  onRemove,
}: {
  task: TodayTask;
  /** Подзадача под своим главным делом. */
  nested: boolean;
  /** Срок, если его стоит показать: в «Сегодня» сегодняшняя дата не пишется. */
  when: When | null;
  /** Где ещё лежит дело: последним во второй строке. */
  place: Place | null;
  /** Счёт подзадач, например «1/3», если самих подзадач под делом не видно. */
  subtasks: string | null;
  selected: boolean;
  /** Выбрано вместе с другими делами. */
  picked?: boolean;
  order: string;
  /** Короткий ответ на действие, на пару секунд вместо второй строки: «Ссылка скопирована». */
  tell: string | null;
  onToggle: (task: TodayTask) => void;
  /** add — с Cmd или Ctrl, range — с Shift: выбрать несколько дел. */
  onSelect: (id: string, how?: "add" | "range") => void;
  onMenu: (id: string, at: Point) => void;
  onFocus: ((id: string) => void) | null;
  onGrab: ReturnType<typeof useGrab>;
  /** Куда свайп влево переносит дело: завтрашнее — на сегодня, остальные — на завтра. */
  later: "today" | "tomorrow";
  onLater: (task: TodayTask) => void;
  onRemove: (task: TodayTask) => void;
}) {
  const time = task.time && task.day ? task.time : null;
  const tagged = task.tags.length > 0;
  // Вторая строка: срок, повтор, подзадачи, метки. Пусто — строки нет.
  const meta =
    when ||
    time ||
    task.repeat ||
    subtasks ||
    task.note ||
    tagged ||
    task.focusMinutes > 0 ||
    place;
  // Свайп вправо — сделано, влево — перенести, а если тянуть дальше — в корзину.
  const right: SwipeAction[] = [
    {
      label: task.done ? t("Вернуть") : t("Сделано"),
      icon: task.done ? ICONS.repeat : ICONS.check,
      tone: task.done ? "quiet" : "done",
      run: () => onToggle(task),
    },
  ];
  const trash: SwipeAction = {
    label: t("В корзину"),
    icon: ICONS.trash,
    tone: "danger",
    run: () => onRemove(task),
  };
  const left: SwipeAction[] = task.done
    ? [trash]
    : [
        {
          label: later === "today" ? t("Сегодня") : t("Завтра"),
          icon: ICONS.calendar,
          tone: "primary",
          run: () => onLater(task),
        },
        trash,
      ];
  return (
    <motion.li
      layout={order ? "position" : false}
      layoutDependency={order}
      // Новое раскрывается, ушедшее сворачивается: соседи съезжают плавно, а не прыгают.
      initial={{ opacity: 0, height: 0, overflow: "hidden" }}
      animate={{
        opacity: 1,
        height: "auto",
        transitionEnd: { overflow: "visible" },
      }}
      exit={{ opacity: 0, height: 0, overflow: "hidden" }}
      transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
      onPointerDown={(event) =>
        onGrab(event, { kind: "task", id: task.id, label: task.title })
      }
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(task.id, { x: event.clientX, y: event.clientY });
      }}
      data-tell={task.id}
      data-nested={nested || undefined}
      data-selected={selected || picked || undefined}
      className={`row-line group rounded-control transition-colors duration-150 ${
        nested ? "ml-9" : ""
      } ${selected || picked ? "bg-primary/15" : "hover:bg-foreground/5"}`}
    >
      <SwipeRow right={right} left={left}>
        <button
          type="button"
          role="checkbox"
          aria-checked={task.done}
          aria-label={task.title}
          onClick={() => onToggle(task)}
          className={`group/check grid shrink-0 place-items-center active:scale-90 ${nested ? "h-9 w-10 pointer-coarse:h-11" : "h-12 w-12"}`}
        >
          <Check
            done={task.done}
            round
            small={nested}
            tone={PRIORITY_CHECK[task.priority]}
          />
        </button>
        <button
          type="button"
          aria-pressed={selected}
          onClick={(event) => onSelect(task.id, how(event))}
          className={`flex min-w-0 flex-1 flex-col justify-center gap-0.5 self-stretch rounded-control pr-3 text-left select-none ${
            nested ? "py-1.5 text-base" : "py-2.5"
          }`}
        >
          {/* Название в одну строку, целиком оно в карточке дела. */}
          <span title={task.title} className="fade-end leading-6">
            <span data-done={task.done} className="strike">
              <TitleText title={task.title} />
            </span>
          </span>
          <TaskTell text={tell} />
          {meta && !tell && (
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
                <span
                  title={t("Повторяется")}
                  className="flex shrink-0 items-center"
                >
                  <Icon path={ICONS.repeat} className="size-3.5" />
                  <span className="sr-only">{t("Повторяется")}</span>
                </span>
              )}
              {subtasks && (
                <span
                  title={t("Подзадачи")}
                  className="flex shrink-0 items-center gap-1 tabular-nums"
                >
                  <Icon path={ICONS.done} className="size-3.5" />
                  {subtasks}
                </span>
              )}
              {task.note && (
                <span
                  title={t("Есть заметка")}
                  className="flex shrink-0 items-center"
                >
                  <Icon path={ICONS.note} className="size-3.5" />
                  <span className="sr-only">{t("Есть заметка")}</span>
                </span>
              )}
              {task.focusMinutes > 0 && (
                <span
                  title={t("Время в фокусе")}
                  className="shrink-0 whitespace-nowrap tabular-nums"
                >
                  {formatDuration(task.focusMinutes)}
                </span>
              )}
              {tagged && (
                <span className={place ? "truncate" : "fade-end flex-1"}>
                  {task.tags.map((tag) => `#${tag}`).join(" ")}
                </span>
              )}
              {/* Список всегда последним: в одном месте у всех строк, а название — во всю ширину. */}
              {place && (
                <span
                  title={place.title}
                  className="flex min-w-0 flex-1 items-center gap-1"
                >
                  {place.parent ? (
                    <Icon path={ICONS.parent} className="size-3.5 shrink-0" />
                  ) : (
                    <ListMark color={place.color} className="size-3.5" />
                  )}
                  <span className="fade-end flex-1">{place.title}</span>
                </span>
              )}
            </span>
          )}
        </button>
        {/* Очки — на одной оси с галочкой. Под мышью «⋯» встаёт ровно на место кружка, а запуск фокуса —
            в пустое место слева от него: ничего не сдвигается. */}
        <span
          onClick={(event) => onSelect(task.id, how(event))}
          className="flex shrink-0 cursor-pointer items-center gap-2 self-stretch pr-3 select-none"
        >
          <span className="flex justify-end transition-opacity duration-150 pointer-fine:w-14 pointer-fine:group-hover:opacity-0 pointer-fine:group-focus-within:opacity-0">
            <span className="grid w-7 place-items-center empty:hidden">
              <DifficultyMark
                difficulty={task.difficulty}
                done={task.done}
                small={nested}
              />
            </span>
          </span>
        </span>
        <span className="pointer-events-none absolute top-1/2 right-3 flex -translate-y-1/2 items-center opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100 focus-within:pointer-events-auto focus-within:opacity-100 pointer-coarse:hidden">
          {onFocus && (
            <button
              type="button"
              aria-label={t("Начать фокус: {0}", task.title)}
              title={t("Начать фокус")}
              onClick={() => onFocus(task.id)}
              className={`${ACTION} text-primary`}
            >
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="size-3.5"
                fill="currentColor"
              >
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
            <Icon path={ICONS.more} className="size-4.5 [stroke-width:1.7]" />
          </button>
        </span>
      </SwipeRow>
    </motion.li>
  );
});
