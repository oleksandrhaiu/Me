"use client";

import { dateLocale, plural, t } from "@/lib/i18n";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Unfold } from "@/components/unfold";
import { MenuItem } from "@/components/menu";
import { withList } from "@/lib/rules/optimistic";
import { monthGrid, shiftMonth, weekStart } from "@/lib/rules/progress";
import { REMINDS, REPEATS, type Remind, type Repeat } from "@/lib/rules/repeat";
import { MAX_DAYS_AHEAD, MAX_DAYS_BACK } from "@/lib/rules/tasks";
import { addDays } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { formatDay } from "./format";
import { tagsOf } from "./lists";
import { useServerNow, useToday } from "./today-provider";
import { ListMark } from "./list-mark";

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", ...options }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** Когда: день, время, напоминание и повтор. */
export interface Schedule {
  day: string | null;
  time?: string | null;
  reminds?: Remind[];
  repeat?: Repeat | null;
}

export const scheduleOf = (task: TodayTask): Schedule => ({
  day: task.day,
  time: task.time ?? null,
  reminds: task.reminds ?? [],
  repeat: task.repeat ?? null,
});

export const remindLabel = (minutes: Remind) =>
  minutes === 0
    ? t("В срок")
    : minutes === 60
      ? t("За час")
      : minutes === 1440
        ? t("За день")
        : t("За {0}", remindSpan(minutes));

/** Словами, а не «10 мин»: в списке это целая фраза. */
const remindSpan = (minutes: Remind) =>
  minutes >= 1440
    ? plural(minutes / 1440, "день|дня|дней")
    : minutes >= 60
      ? plural(minutes / 60, "час|часа|часов")
      : plural(minutes, "минуту|минуты|минут");

const REPEAT_LABELS: Record<Repeat, () => string> = {
  daily: () => t("Каждый день"),
  weekdays: () => t("По будням"),
  weekly: () => t("Каждую неделю"),
  monthly: () => t("Каждый месяц"),
};
export const repeatLabel = (repeat: Repeat) => REPEAT_LABELS[repeat]();

/** Напоминание по умолчанию из настроек. */
export const autoReminds = (auto: Remind | null): Remind[] => (auto === null ? [] : [auto]);

/**
 * Календарь и подробности. День выбирается нажатием, а применяется всё вместе по «Готово»:
 * можно сразу поставить время, напоминание и повтор. Прошедшие дни тоже можно, дело станет просроченным.
 */
export function DatePicker({
  value,
  onPick,
}: {
  value: Schedule;
  onPick: (schedule: Schedule) => void;
}) {
  const { dayDate: today, timeZone, prefs } = useToday().state;
  const serverNow = useServerNow();
  // После полуночи день ещё не сменился: «Сегодня» — вчерашнее число по календарю. Подсказываем,
  // иначе дело на календарное «сегодня» уходит в «Предстоящие» и будто пропадает.
  const calendarToday = new Intl.DateTimeFormat("en-CA", { timeZone }).format(serverNow);
  const night = calendarToday > today;
  const [draft, setDraft] = useState<Schedule>({
    day: value.day,
    time: value.time ?? null,
    reminds: value.reminds ?? [],
    repeat: value.repeat ?? null,
  });
  const [month, setMonth] = useState((value.day ?? today).slice(0, 7));
  const quick: [string, string][] = [
    [t("Сегодня"), today],
    [t("Завтра"), addDays(today, 1)],
    [t("Понедельник"), addDays(weekStart(today), 7)],
  ];
  const arrow =
    "grid size-8 place-items-center rounded-lg text-muted hover:bg-foreground/8 hover:text-foreground disabled:opacity-30";
  const first = addDays(today, -MAX_DAYS_BACK);
  const pickDay = (day: string) => setDraft((current) => ({ ...current, day }));
  const row = "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm";
  const control =
    "w-38 shrink-0 rounded-lg bg-foreground/5 px-2 py-1.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-primary disabled:opacity-40";

  return (
    <div data-wide className="flex flex-col gap-2 p-1">
      <div className="flex gap-1">
        {quick.map(([label, day]) => (
          <button
            key={label}
            type="button"
            aria-pressed={day === draft.day}
            onClick={() => pickDay(day)}
            className="flex-1 rounded-lg bg-foreground/4 px-2 py-1.5 text-xs font-semibold transition-colors hover:bg-foreground/10 aria-pressed:bg-primary/25"
          >
            {label}
          </button>
        ))}
      </div>
      {night && (
        <p className="px-1 text-xs text-muted">
          {t("Ночью «Сегодня» — это ещё {0}", formatDay(today))}
        </p>
      )}
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={t("Предыдущий месяц")}
          disabled={month <= first.slice(0, 7)}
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
              aria-pressed={day === draft.day}
              disabled={day < first || day > addDays(today, MAX_DAYS_AHEAD)}
              onClick={() => pickDay(day)}
              className={`grid h-8 place-items-center rounded-lg text-sm tabular-nums transition-colors disabled:opacity-25 ${
                day === draft.day
                  ? `font-bold text-background ${day < today ? "bg-late" : "bg-primary"}`
                  : day === today
                    ? "font-bold text-primary hover:bg-foreground/10"
                    : day < today
                      ? "text-muted/70 hover:bg-foreground/10"
                      : "hover:bg-foreground/10"
              }`}
            >
              {Number(day.slice(8))}
            </button>
          ) : (
            <span key={`empty-${index}`} />
          ),
        )}
      </div>
      <div className="flex flex-col border-t border-foreground/8 pt-1.5">
        <label className={row}>
          <Icon path={ICONS.focus} className="size-4 text-muted" />
          <span className="min-w-0 flex-1 truncate text-muted">{t("Время")}</span>
          <input
            type="time"
            value={draft.time ?? ""}
            disabled={!draft.day}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                time: event.target.value || null,
                // Время появилось — напоминание по умолчанию, если так выбрано в настройках.
                reminds: !event.target.value
                  ? []
                  : current.time || current.reminds?.length
                    ? current.reminds
                    : autoReminds(prefs.notify.autoRemind),
              }))
            }
            className={`${control} tabular-nums`}
          />
        </label>
        {/* Без времени напоминать не о чем. */}
        <Unfold show={Boolean(draft.time)}>
          <RemindSelect
            value={draft.reminds ?? []}
            onChange={(reminds) => setDraft((current) => ({ ...current, reminds }))}
          />
        </Unfold>
        <label className={row}>
          <Icon path={ICONS.repeat} className="size-4 text-muted" />
          <span className="min-w-0 flex-1 truncate text-muted">{t("Повтор")}</span>
          <select
            value={draft.repeat ?? ""}
            disabled={!draft.day}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                repeat: (event.target.value || null) as Repeat | null,
              }))
            }
            className={control}
          >
            <option value="">{t("Не повторять")}</option>
            {REPEATS.map((repeat) => (
              <option key={repeat} value={repeat}>
                {repeatLabel(repeat)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={() => onPick({ day: null, time: null, reminds: [], repeat: null })}
          className="btn btn-sm flex-1"
        >
          {t("Убрать")}
        </button>
        <button
          type="button"
          onClick={() => onPick(draft)}
          className="btn btn-primary btn-sm flex-1"
        >
          {t("Готово")}
        </button>
      </div>
    </div>
  );
}

/**
 * Напоминания списком. Их сколько угодно, поэтому выбор список не закрывает. Он встаёт вверх, поверх
 * календаря: там ему всегда хватает места, и окошко не меняет высоту.
 */
function RemindSelect({
  value,
  onChange,
}: {
  value: Remind[];
  onChange: (reminds: Remind[]) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    // На window: раньше окошка с календарём, иначе Esc закрыл бы его вместе со списком.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  const item =
    "flex min-h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-semibold transition-colors hover:bg-foreground/8 pointer-coarse:min-h-11";
  const check = (on: boolean) => (
    <Icon path={ICONS.check} className={`size-4 shrink-0 text-primary ${on ? "" : "invisible"}`} />
  );

  return (
    <div ref={ref} className="relative flex items-center gap-2.5 px-2 py-1.5 text-sm">
      <Icon path={ICONS.bell} className="size-4 shrink-0 text-muted" />
      <span className="min-w-0 flex-1 truncate text-muted">{t("Напомнить")}</span>
      <button
        type="button"
        aria-label={`${t("Напомнить")}: ${value.map(remindLabel).join(", ") || t("Не напоминать")}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-38 shrink-0 items-center gap-1 rounded-lg bg-foreground/5 px-2 py-1.5 text-left font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="min-w-0 flex-1 truncate">
          {value.length ? remindLabel(value[0]) : t("Не напоминать")}
        </span>
        {value.length > 1 && <span className="shrink-0 text-muted">+{value.length - 1}</span>}
        <Icon path={ICONS.next} className="size-3.5 shrink-0 rotate-90" />
      </button>
      {open && (
        <div
          role="group"
          aria-label={t("Напомнить")}
          className="pop-in absolute right-2 bottom-full z-10 max-h-84 w-48 overflow-y-auto overscroll-contain rounded-control border border-foreground/10 bg-raised p-1 shadow-xl shadow-shade/50 pointer-coarse:max-h-72"
        >
          <button
            type="button"
            aria-pressed={!value.length}
            onClick={() => {
              onChange([]);
              setOpen(false);
            }}
            className={item}
          >
            {check(!value.length)}
            {t("Не напоминать")}
          </button>
          {REMINDS.map((minutes) => {
            const on = value.includes(minutes);
            return (
              <button
                key={minutes}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onChange(
                    on
                      ? value.filter((one) => one !== minutes)
                      : [...value, minutes].toSorted((a, b) => a - b),
                  )
                }
                className={item}
              >
                {check(on)}
                {remindLabel(minutes)}
              </button>
            );
          })}
        </div>
      )}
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
        {[{ id: null, title: t("Без списка"), color: null }, ...state.lists].map(
          ({ id, title, color }) => (
            <MenuItem key={id ?? "none"} selected={id === value} onSelect={() => onPick(id)}>
              {id && <ListMark color={color} className="size-4" />}
              <span className="min-w-0 truncate">{title}</span>
            </MenuItem>
          ),
        )}
      </div>
      <AddRow
        label={t("Новый список")}
        maxLength={60}
        onAdd={(title) => {
          const list = { id: crypto.randomUUID(), title, color: null, folderId: null };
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
        aria-label={t("Найти задачу")}
        placeholder={t("Найти задачу")}
        value={query}
        onInput={(event: FormEvent<HTMLInputElement>) => setQuery(event.currentTarget.value)}
        className="mb-1 w-full rounded-lg bg-background/60 px-3 py-2 text-base outline-none placeholder:text-muted focus:ring-2 focus:ring-primary md:text-sm"
      />
      <div className={SCROLL}>
        {task.parentId && (
          <MenuItem selected={false} onSelect={() => onPick(null)}>
            {t("Сделать отдельной задачей")}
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
