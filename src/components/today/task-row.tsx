"use client";

import { t } from "@/lib/i18n";
import { motion } from "motion/react";
import { memo, type MouseEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { SwipeRow, type SwipeAction } from "@/components/swipe-row";
import type { Point } from "@/components/popover";
import type { Priority } from "@/lib/rules/tasks";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyMark } from "./difficulty";
import type { useGrab } from "./drag";
import { formatDate, formatShortDay } from "./format";
import { ListMark } from "./list-mark";
import { TaskTell } from "./task-tell";
import { TitleText } from "./title-text";
import { remindLabel } from "./task-options";
import { useToday } from "./today-provider";
import { usePassed } from "./use-passed";
import type { ListColor } from "@/lib/rules/list-color";

/** Cmd или Ctrl добавляет дело к выбранным, Shift — все дела до него. */
const how = (event: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }) =>
  event.metaKey || event.ctrlKey
    ? ("add" as const)
    : event.shiftKey
      ? ("range" as const)
      : undefined;

/** Что можно поменять прямо из строки: нажал на срок — открылся срок, а не карточка. */
export type RowPart = "date" | "tags" | "list" | "parent" | "points" | "note";

/** Нажимаемая мелочь справа: во всю высоту строки, чтобы в неё легко попасть. */
const PART =
  "flex items-center gap-2 self-stretch px-1.5 transition-colors hover:text-foreground pointer-coarse:pl-3";
/** Метки и список — низкая строка, пальцем в неё не попасть: на телефоне она открывает карточку. */
const LOW_PART =
  "min-w-0 rounded transition-colors hover:text-foreground pointer-coarse:pointer-events-none";

const ACTION = "grid size-7 place-items-center rounded-lg transition-colors hover:bg-foreground/10";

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
export type When = { day: string; text: string; tone: keyof typeof WHEN_TONE };
/** Где ещё лежит дело: список со своим значком или главное дело. */
export type Place = {
  title: string;
  color: ListColor | null;
  parent?: boolean;
};

/** Срок справа, как в TickTick: одно время цветом, без значков. Дата целиком и напоминания — в подсказке. */
function Due({ task, when, time }: { task: TodayTask; when: When | null; time: string | null }) {
  const today = useToday().state.dayDate;
  const passed = usePassed(task);
  const day = when?.day ?? task.day ?? today;
  const tone = task.done
    ? "plain"
    : passed
      ? "late"
      : (when?.tone ?? (day === today ? "today" : "plain"));
  const near = formatShortDay(day, today, true);
  const date = formatDate(day);
  const reminds = passed ? [] : (task.reminds ?? []);
  const title = [
    [tone === "late" && t("Просрочено"), near, near !== date && date, time]
      .filter(Boolean)
      .join(", "),
    reminds.length > 0 && `${t("Напомнить")}: ${reminds.map(remindLabel).join(", ")}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <span title={title} className={`whitespace-nowrap tabular-nums ${WHEN_TONE[tone]}`}>
      {[when?.text, time].filter(Boolean).join(" ")}
    </span>
  );
}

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
  /** part — открыть сразу одно: срок, очки, список. */
  onMenu: (id: string, at: Point, part?: RowPart) => void;
  onFocus: ((id: string) => void) | null;
  onGrab: ReturnType<typeof useGrab>;
  /** Куда свайп влево переносит дело: завтрашнее — на сегодня, остальные — на завтра. */
  later: "today" | "tomorrow";
  onLater: (task: TodayTask) => void;
  onRemove: (task: TodayTask) => void;
}) {
  const time = task.time && task.day ? task.time : null;
  const tagged = task.tags.length > 0;
  // Вторая строка — только метки и список, остальное справа. Пусто — строки нет.
  const meta = tagged || place;
  const edit = (part: RowPart) => (event: MouseEvent<HTMLElement>) => {
    // С Cmd, Ctrl и Shift строку выбирают, где бы ни нажали.
    if (how(event)) return;
    event.stopPropagation();
    const box = event.currentTarget.getBoundingClientRect();
    const right = part === "tags" || part === "list" || part === "parent" ? 0 : 264;
    onMenu(task.id, { x: right ? box.right - right : box.left, y: box.bottom + 4 }, part);
  };
  // Сделанное и начатое не меняют: сложность, как и в карточке, стоит на месте.
  const canRate = !task.done && task.focusMinutes === 0;
  const due = (when || time) && <Due task={task} when={when} time={time} />;
  const repeat = task.repeat && (
    <span title={t("Повторяется")}>
      <Icon path={ICONS.repeat} className="size-3.5" />
      <span className="sr-only">{t("Повторяется")}</span>
    </span>
  );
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
      onPointerDown={(event) => onGrab(event, { kind: "task", id: task.id, label: task.title })}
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
          <Check done={task.done} round small={nested} tone={PRIORITY_CHECK[task.priority]} />
        </button>
        <div
          onClick={(event) => onSelect(task.id, how(event))}
          className={`flex min-w-0 flex-1 cursor-pointer flex-col justify-center gap-0.5 self-stretch pr-2 select-none ${
            nested ? "py-1.5 text-base" : "py-2.5"
          }`}
        >
          {/* Название в одну строку, целиком оно в карточке дела. */}
          <button
            type="button"
            aria-pressed={selected}
            title={task.title}
            className="fade-end rounded-control text-left leading-6"
          >
            <span data-done={task.done} className="strike">
              <TitleText title={task.title} />
            </span>
          </button>
          <TaskTell text={tell} />
          {meta && !tell && (
            <span className="flex min-w-0 items-center gap-3 text-xs leading-4 text-muted">
              {tagged && (
                <button
                  type="button"
                  aria-label={t("Метки: {0}", task.tags.join(", "))}
                  onClick={edit("tags")}
                  className={`${LOW_PART} truncate`}
                >
                  {task.tags.map((tag) => `#${tag}`).join(" ")}
                </button>
              )}
              {/* Список всегда последним: в одном месте у всех строк, а название — во всю ширину. */}
              {place && (
                <button
                  type="button"
                  title={place.title}
                  onClick={edit(place.parent ? "parent" : "list")}
                  className={`${LOW_PART} flex items-center gap-1`}
                >
                  {place.parent ? (
                    <Icon path={ICONS.parent} className="size-3.5 shrink-0" />
                  ) : (
                    <ListMark color={place.color} className="size-3.5" />
                  )}
                  <span className="truncate">{place.title}</span>
                </button>
              )}
            </span>
          )}
        </div>
        {/* Справа, как в TickTick: что есть у задачи и срок, каждое открывает своё. Очки — на одной оси с галочкой.
            Под мышью слева от них, в пустом месте, встают фокус и «⋯»: ничего не сдвигается. */}
        <span
          onClick={(event) => onSelect(task.id, how(event))}
          className="flex shrink-0 cursor-pointer items-center self-stretch pr-1.5 text-xs text-muted select-none"
        >
          <span className="mr-0.5 flex items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:hidden">
            {onFocus && (
              <button
                type="button"
                aria-label={t("Начать фокус: {0}", task.title)}
                title={t("Начать фокус")}
                onClick={(event) => {
                  event.stopPropagation();
                  onFocus(task.id);
                }}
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
                event.stopPropagation();
                const box = event.currentTarget.getBoundingClientRect();
                onMenu(task.id, { x: box.right - 264, y: box.bottom + 4 });
              }}
              className={`${ACTION} hover:text-foreground`}
            >
              <Icon path={ICONS.more} className="size-4.5 [stroke-width:1.7]" />
            </button>
          </span>
          {subtasks && (
            <span title={t("Подзадачи")} className="px-1.5 tabular-nums">
              {subtasks}
            </span>
          )}
          {task.note && (
            <button
              type="button"
              aria-label={t("Есть заметка")}
              title={t("Есть заметка")}
              onClick={edit("note")}
              className={PART}
            >
              <Icon path={ICONS.note} className="size-3.5" />
            </button>
          )}
          {(repeat || due) &&
            (task.done ? (
              <span className="flex items-center gap-2 px-1.5">
                {repeat}
                {due}
              </span>
            ) : (
              <button
                type="button"
                data-part="date"
                onClick={edit("date")}
                className={`${PART} hover:underline`}
              >
                {repeat}
                {due}
              </button>
            ))}
          {canRate ? (
            <button
              type="button"
              data-part="points"
              onClick={edit("points")}
              className="grid min-w-10 place-items-center self-stretch transition-transform empty:hidden active:scale-92 pointer-coarse:min-w-11 pointer-fine:hover:scale-108"
            >
              <DifficultyMark difficulty={task.difficulty} small={nested} />
            </button>
          ) : (
            <span className="grid min-w-10 place-items-center empty:hidden pointer-coarse:min-w-11">
              <DifficultyMark difficulty={task.difficulty} done={task.done} small={nested} />
            </span>
          )}
        </span>
      </SwipeRow>
    </motion.li>
  );
});
