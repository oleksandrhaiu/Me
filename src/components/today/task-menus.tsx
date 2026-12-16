"use client";

import { Menu, MenuItem } from "@/components/menu";
import { DIFFICULTIES, MAX_HARD_TASKS, REWARD, type Difficulty } from "@/lib/rules/points";
import { PRIORITIES, type Priority } from "@/lib/rules/tasks";
import { addDays, isWeekend } from "@/lib/rules/time";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import { formatShortDay } from "./format";
import { useToday } from "./today-provider";

const PRIORITY: Record<Priority, { label: string; tone: string }> = {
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
  onChange,
}: {
  value: Priority;
  onChange: (priority: Priority) => void;
}) {
  return (
    <Menu
      label={`Приоритет: ${PRIORITY[value].label}`}
      trigger={
        <>
          <Flag priority={value} />
          {value > 0 ? PRIORITY[value].label : "Приоритет"}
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
  let weekend = addDays(today, 1);
  while (!isWeekend(weekend)) weekend = addDays(weekend, 1);
  const options: [string, string | null][] = [
    ["Сегодня", today],
    ["Завтра", addDays(today, 1)],
    ["В выходные", weekend],
    ["Без даты", null],
  ];

  return (
    <Menu
      label={`Дата: ${formatShortDay(value, today)}`}
      disabled={disabled}
      trigger={
        <>
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path d="M5 1.5v2m6-2v2M2.5 6.5h11M4 3h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 12 14H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 3Z" />
          </svg>
          {formatShortDay(value, today)}
        </>
      }
    >
      {(close) => (
        <>
          {options.map(([label, day]) => (
            <MenuItem
              key={label}
              selected={day === value}
              onSelect={() => {
                onChange(day);
                close();
              }}
            >
              {label}
            </MenuItem>
          ))}
          <label className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-semibold">
            Дата
            <input
              type="date"
              min={today}
              value={value ?? ""}
              onChange={(event) => {
                if (event.target.value >= today) onChange(event.target.value);
              }}
              className="rounded-lg bg-background/60 px-2 py-1 font-mono text-base"
            />
          </label>
        </>
      )}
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
}: {
  value: Difficulty;
  onChange: (difficulty: Difficulty) => void;
  day: string | null;
  exceptId?: string;
  disabled?: boolean;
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
          {DIFFICULTY[value].label}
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
            Сложных в день — до {MAX_HARD_TASKS}. Фокус по таймеру даёт очки сверх этого
          </p>
        </>
      )}
    </Menu>
  );
}
