"use client";

import { dateLocale, t } from "@/lib/i18n";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { withList } from "@/lib/rules/optimistic";
import { monthGrid, shiftMonth, weekStart } from "@/lib/rules/progress";
import { MAX_DAYS_AHEAD } from "@/lib/rules/tasks";
import { addDays, isWeekend } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { formatDay } from "./format";
import { tagsOf } from "./lists";
import { useToday } from "./today-provider";

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", ...options }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** Частые варианты одним нажатием, остальные дни в календаре. */
export function DatePicker({
  value,
  onPick,
}: {
  value: string | null;
  onPick: (day: string | null) => void;
}) {
  const today = useToday().state.dayDate;
  const [month, setMonth] = useState((value ?? today).slice(0, 7));
  let weekend = addDays(today, 1);
  while (!isWeekend(weekend)) weekend = addDays(weekend, 1);
  const quick: [string, string | null][] = [
    [t("Сегодня"), today],
    [t("Завтра"), addDays(today, 1)],
    [t("Выходные"), weekend],
    [t("Понедельник"), addDays(weekStart(today), 7)],
    [t("+7 дней"), addDays(today, 7)],
    [t("Без даты"), null],
  ];
  const arrow =
    "grid size-8 place-items-center rounded-lg text-muted hover:bg-white/7 hover:text-foreground disabled:opacity-30";

  return (
    <div className="flex flex-col gap-2 p-1">
      <div className="grid grid-cols-2 gap-1">
        {quick.map(([label, day]) => (
          <button
            key={label}
            type="button"
            aria-pressed={day === value}
            onClick={() => onPick(day)}
            className={`flex items-baseline justify-between gap-1 rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition-colors ${
              day === value ? "bg-primary/25" : "bg-white/4 hover:bg-white/10"
            }`}
          >
            {label}
            {day && (
              <span className="text-xs font-normal text-muted">
                {format(day, { weekday: "short" })}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={t("Предыдущий месяц")}
          disabled={month <= today.slice(0, 7)}
          onClick={() => setMonth(shiftMonth(month, -1))}
          className={arrow}
        >
          <Icon path={ICONS.back} />
        </button>
        <p aria-live="polite" className="text-sm font-bold first-letter:uppercase">
          {format(`${month}-01`, { month: "long", year: "numeric" })}
        </p>
        <button
          type="button"
          aria-label={t("Следующий месяц")}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={arrow}
        >
          <Icon path={ICONS.next} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center">
        {[t("Пн"), t("Вт"), t("Ср"), t("Чт"), t("Пт"), t("Сб"), t("Вс")].map((name) => (
          <span key={name} aria-hidden className="pb-1 text-xs text-muted">
            {name}
          </span>
        ))}
        {monthGrid(month).map((day, index) =>
          day ? (
            <button
              key={day}
              type="button"
              aria-label={formatDay(day)}
              aria-pressed={day === value}
              disabled={day < today || day > addDays(today, MAX_DAYS_AHEAD)}
              onClick={() => onPick(day)}
              className={`grid h-8 place-items-center rounded-lg font-mono text-sm tabular-nums transition-colors disabled:opacity-25 ${
                day === value
                  ? "bg-primary font-bold text-background"
                  : day === today
                    ? "font-bold text-primary hover:bg-white/10"
                    : "hover:bg-white/10"
              }`}
            >
              {Number(day.slice(8))}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
    </div>
  );
}

function AddRow({
  label,
  maxLength,
  onAdd,
}: {
  label: string;
  maxLength: number;
  onAdd: (text: string) => void;
}) {
  // Не form: меню бывает внутри формы добавления, а вложенные формы запрещены.
  return (
    <input
      aria-label={label}
      placeholder={`+ ${label}`}
      maxLength={maxLength}
      autoComplete="off"
      enterKeyHint="done"
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        const text = event.currentTarget.value.trim();
        event.currentTarget.value = "";
        if (text) onAdd(text);
      }}
      className="mt-1 w-full rounded-lg bg-background/60 px-3 py-2 text-base outline-none placeholder:text-muted focus:ring-2 focus:ring-primary md:text-sm"
    />
  );
}

const SCROLL = "flex max-h-64 flex-col overflow-y-auto overscroll-contain";

/** Свои списки. Новый создаётся здесь же, и дело сразу попадает в него. */
export function ListOptions({
  value,
  onPick,
}: {
  value: string | null;
  onPick: (listId: string | null) => void;
}) {
  const { state, act } = useToday();
  return (
    <>
      <div className={SCROLL}>
        {[{ id: null, title: t("Без списка"), emoji: null }, ...state.lists].map(
          ({ id, title, emoji }) => (
            <MenuItem key={id ?? "none"} selected={id === value} onSelect={() => onPick(id)}>
              {emoji && <span aria-hidden>{emoji}</span>}
              <span className="min-w-0 truncate">{title}</span>
            </MenuItem>
          ),
        )}
      </div>
      <AddRow
        label={t("Новый список")}
        maxLength={60}
        onAdd={(title) => {
          const list = { id: crypto.randomUUID(), title, emoji: null, folderId: null };
          act("POST", "/api/lists", list, withList(list));
          onPick(list.id);
        }}
      />
    </>
  );
}

/** Метки включаются и выключаются, меню при этом остаётся открытым. */
export function TagOptions({
  value,
  onChange,
}: {
  value: string[];
  onChange: (tags: string[]) => void;
}) {
  const known = tagsOf(useToday().state.tasks);
  const tags = [...new Set([...value, ...known])];
  return (
    <>
      <div className={SCROLL}>
        {tags.map((tag) => (
          <MenuItem
            key={tag}
            selected={value.includes(tag)}
            onSelect={() =>
              onChange(value.includes(tag) ? value.filter((item) => item !== tag) : [...value, tag])
            }
          >
            <span className="min-w-0 truncate">#{tag}</span>
          </MenuItem>
        ))}
      </div>
      <AddRow
        label={t("Новая метка")}
        maxLength={30}
        onAdd={(text) => {
          const tag = text.replace(/^#+/, "").trim();
          const same = (item: string) => item.toLowerCase() === tag.toLowerCase();
          if (tag && !value.some(same)) onChange([...value, tags.find(same) ?? tag]);
        }}
      />
    </>
  );
}

/** Выбор главного дела. Подзадачи в списке не показываются: вложенность одна. */
export function ParentOptions({
  task,
  onPick,
}: {
  task: TodayTask;
  onPick: (parentId: string | null) => void;
}) {
  const { tasks } = useToday().state;
  const [query, setQuery] = useState("");
  const found = tasks.filter(
    (item) =>
      item.id !== task.id &&
      !item.done &&
      !item.archived &&
      item.parentId === null &&
      item.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <input
        aria-label={t("Найти дело")}
        placeholder={t("Найти дело")}
        value={query}
        onInput={(event: FormEvent<HTMLInputElement>) => setQuery(event.currentTarget.value)}
        className="mb-1 w-full rounded-lg bg-background/60 px-3 py-2 text-base outline-none placeholder:text-muted focus:ring-2 focus:ring-primary md:text-sm"
      />
      <div className={SCROLL}>
        {task.parentId && (
          <MenuItem selected={false} onSelect={() => onPick(null)}>
            {t("Сделать отдельным делом")}
          </MenuItem>
        )}
        {found.map((item) => (
          <MenuItem
            key={item.id}
            selected={item.id === task.parentId}
            onSelect={() => onPick(item.id)}
          >
            <span className="min-w-0 truncate">{item.title}</span>
          </MenuItem>
        ))}
        {found.length === 0 && (
          <p className="px-3 py-2 text-sm text-muted">{t("Ничего не нашлось")}</p>
        )}
      </div>
    </>
  );
}
