"use client";

import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { DIFFICULTIES, MAX_HARD_TASKS, REWARD, type Difficulty } from "@/lib/rules/points";
import { PRIORITIES, type Priority } from "@/lib/rules/tasks";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import { formatShortDay } from "./format";
import { withEmoji } from "./lists";
import { DatePicker, ListOptions, TagOptions } from "./task-options";
import { useToday } from "./today-provider";

export const PRIORITY: Record<Priority, { label: string; tone: string }> = {
  3: { label: "Высокий", tone: "text-danger" },
  2: { label: "Средний", tone: "text-amber" },
  1: { label: "Низкий", tone: "text-primary" },
  0: { label: "Без приоритета", tone: "text-muted" },
};

export function Flag({ priority }: { priority: Priority }) {
  return (
    <svg
      role="img"
      aria-label={`Приоритет: ${PRIORITY[priority].label}`}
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
      label={`Приоритет: ${PRIORITY[value].label}`}
      trigger={
        <>
          <Flag priority={value} />
          {!compact && (value > 0 ? PRIORITY[value].label : "Приоритет")}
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

export function DayMenu({
  value,
  onChange,
  disabled,
}: {
  value: string | null;
  onChange: (day: string | null) => void;
  disabled?: boolean;
}) {
  const today = useToday().state.dayDate;
  return (
    <Menu
      wide
      label={`Дата: ${formatShortDay(value, today)}`}
      disabled={disabled}
      trigger={
        <>
          <Icon path={ICONS.calendar} />
          {formatShortDay(value, today)}
        </>
      }
    >
      {(close) => (
        <DatePicker
          value={value}
          onPick={(day) => {
            onChange(day);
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
  const title = list ? withEmoji(list) : "Без списка";
  return (
    <Menu
      label={`Список: ${title}`}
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
      label={`Метки: ${value.join(", ") || "нет"}`}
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
}: {
  value: Difficulty;
  onChange: (difficulty: Difficulty) => void;
  day: string | null;
  exceptId?: string;
  disabled?: boolean;
  /** Только значок и цена. */
  compact?: boolean;
}) {
  const { tasks } = useToday().state;
  const hard = tasks.filter(
    (task) =>
      day !== null && task.day === day && task.difficulty === "hard" && task.id !== exceptId,
  ).length;

  return (
    <Menu
      label={`Сложность: ${DIFFICULTY[value].label}`}
      disabled={disabled}
      trigger={
        <>
          <DifficultyMark difficulty={value} />
          {!compact && DIFFICULTY[value].label}
          <span className="text-success">+{REWARD[value].bonus}</span>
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
              <span className="flex-1">{DIFFICULTY[difficulty].label}</span>
              <span className="text-success">+{REWARD[difficulty].bonus}</span>
            </MenuItem>
          ))}
          <p className="px-3 py-2 text-xs text-muted">
            Не больше {MAX_HARD_TASKS} сложных в день
          </p>
        </>
      )}
    </Menu>
  );
}
