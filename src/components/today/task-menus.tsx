"use client";

import { t } from "@/lib/i18n";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { DIFFICULTIES, MAX_HARD_TASKS, type Difficulty } from "@/lib/rules/points";
import { PRIORITIES, type Priority } from "@/lib/rules/tasks";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import { formatShortDay } from "./format";
import { DatePicker, ListOptions, TagOptions, type Schedule } from "./task-options";
import { useToday } from "./today-provider";
import { usePassed } from "./use-passed";
import { hasPoints } from "@/lib/rules/prefs";

export const PRIORITY: Record<Priority, { label: string; tone: string }> = {
  3: {
    get label() {
      return t("Высокий");
    },
    tone: "text-high",
  },
  2: {
    get label() {
      return t("Средний");
    },
    tone: "text-mid",
  },
  1: {
    get label() {
      return t("Низкий");
    },
    tone: "text-low",
  },
  0: {
    get label() {
      return t("Без приоритета");
    },
    tone: "text-muted",
  },
};

export function Flag({ priority }: { priority: Priority }) {
  return (
    <svg
      role="img"
      aria-label={t("Приоритет: {0}", PRIORITY[priority].label)}
      viewBox="0 0 16 16"
      className={`size-4 shrink-0 ${PRIORITY[priority].tone}`}
      fill={priority > 0 ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3.5 14.5v-12h8.5l-2 3.2 2 3.3H3.5" />
    </svg>
  );
}

export function PriorityMenu({
  value,
  compact = false,
  onChange,
}: {
  value: Priority;
  /** Только значок. */
  compact?: boolean;
  onChange: (priority: Priority) => void;
}) {
  return (
    <Menu
      label={t("Приоритет: {0}", PRIORITY[value].label)}
      trigger={
        <>
          <Flag priority={value} />
          {!compact && (value > 0 ? PRIORITY[value].label : t("Приоритет"))}
        </>
      }
    >
      {(close) =>
        PRIORITIES.map((priority) => (
          <MenuItem
            key={priority}
            selected={priority === value}
            onSelect={() => {
              onChange(priority);
              close();
            }}
          >
            <Flag priority={priority} />
            {PRIORITY[priority].label}
          </MenuItem>
        ))
      }
    </Menu>
  );
}

/** «Завтра, 18:30» — день и время, если оно есть. */
export const whenText = ({ day, time }: Schedule, today: string) =>
  [formatShortDay(day, today), day && time].filter(Boolean).join(", ");

export function DayMenu({
  value,
  since = null,
  onChange,
  disabled,
}: {
  value: Schedule;
  /** С какого дня дело просрочено (overdueSince): пишем его, как в списке. */
  since?: string | null;
  onChange: (schedule: Schedule) => void;
  disabled?: boolean;
}) {
  const today = useToday().state.dayDate;
  const passed = usePassed({ ...value, done: disabled });
  const late = passed || since !== null || (value.day !== null && value.day < today);
  const text = whenText({ ...value, day: since ?? value.day }, today);
  return (
    <Menu
      wide
      label={t("Дата: {0}", text)}
      disabled={disabled}
      trigger={
        <>
          <Icon path={ICONS.calendar} />
          <span className={`truncate ${late ? "text-late" : ""}`}>{text}</span>
          {Boolean(value.reminds?.length) && !passed && (
            <Icon path={ICONS.bell} className="size-3.5" />
          )}
          {value.repeat && <Icon path={ICONS.repeat} className="size-3.5" />}
        </>
      }
    >
      {(close) => (
        <DatePicker
          value={value}
          onPick={(schedule) => {
            onChange(schedule);
            close();
          }}
        />
      )}
    </Menu>
  );
}

export function ListMenu({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (listId: string | null) => void;
}) {
  const list = useToday().state.lists.find(({ id }) => id === value);
  const title = list ? list.title : t("Без списка");
  return (
    <Menu
      label={t("Список: {0}", title)}
      trigger={
        <>
          <Icon path={ICONS.list} />
          {list && <span className="max-w-28 truncate">{title}</span>}
        </>
      }
    >
      {(close) => (
        <ListOptions
          value={value}
          onPick={(listId) => {
            onChange(listId);
            close();
          }}
        />
      )}
    </Menu>
  );
}

export function TagMenu({
  value,
  onChange,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
}) {
  return (
    <Menu
      label={t("Метки: {0}", value.join(", ") || t("нет"))}
      trigger={
        <>
          <Icon path={ICONS.tag} />
          {value.length > 0 && (
            <span className="max-w-28 truncate">{value.map((tag) => `#${tag}`).join(" ")}</span>
          )}
        </>
      }
    >
      {() => <TagOptions value={value} onChange={onChange} />}
    </Menu>
  );
}

/** Сложность вместе с ценой: сразу видно, сколько очков даст дело. */
export function DifficultyMenu({
  value,
  onChange,
  day,
  exceptId,
  disabled,
  compact = false,
  small = false,
}: {
  value: Difficulty;
  onChange: (difficulty: Difficulty) => void;
  day: string | null;
  exceptId?: string;
  disabled?: boolean;
  /** Только кружок с очками. */
  compact?: boolean;
  /** Кружок мельче — у подзадач. */
  small?: boolean;
}) {
  const { tasks, prefs } = useToday().state;
  const hard = tasks.filter(
    (task) =>
      day !== null && task.day === day && task.difficulty === "hard" && task.id !== exceptId,
  ).length;
  if (!hasPoints(prefs.pointsMode)) return null;

  return (
    <Menu
      label={t("Сложность: {0}", DIFFICULTY[value].label)}
      disabled={disabled}
      trigger={
        <>
          <DifficultyMark difficulty={value} small={small} />
          {!compact && DIFFICULTY[value].label}
        </>
      }
    >
      {(close) => (
        <>
          {DIFFICULTIES.map((difficulty) => (
            <MenuItem
              key={difficulty}
              selected={difficulty === value}
              disabled={difficulty === "hard" && hard >= MAX_HARD_TASKS}
              onSelect={() => {
                onChange(difficulty);
                close();
              }}
            >
              <DifficultyMark difficulty={difficulty} />
              <span>{DIFFICULTY[difficulty].label}</span>
            </MenuItem>
          ))}
          <p className="basis-full px-3 py-2 text-xs text-muted">
            {t("В кружке — очки за выполнение. Сложных не больше {0} в день", MAX_HARD_TASKS)}
          </p>
        </>
      )}
    </Menu>
  );
}
