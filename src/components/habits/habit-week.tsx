"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { reload, reloadAll, useRemote } from "@/components/people/remote";
import { formatDay } from "@/components/today/format";
import { HabitCheck } from "@/components/today/habit-check";
import { useToday } from "@/components/today/today-provider";
import { weekdayNames } from "@/components/today/weekdays";
import { t } from "@/lib/i18n";
import { isDue, timesOf, weekdayOf } from "@/lib/rules/habit-days";
import { amountOf, tapBody } from "@/lib/rules/habit-goal";
import { isAwaited, isSkipped } from "@/lib/rules/habit-week";
import { shiftMonth } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import type { HabitMarks } from "@/lib/today/habits";
import type { TodayHabit } from "@/lib/today/types";
import { linkedTitle } from "./habit-sleep";
import { Month } from "./month";

const DAY_MS = 86_400_000;

/** Дальше года назад отметки не меняются (lib/today/habits.ts). */
const MAX_BACK = 51;
const WEEKS = Array.from({ length: MAX_BACK + 1 }, (_, index) => MAX_BACK - index);

const weekDays = (today: string, back: number) =>
  Array.from({ length: 7 }, (_, index) => addDays(today, index - 6 - 7 * back));
const marksPath = (from: string, to: string) => `/api/habits/marks?from=${from}&to=${to}`;

/** Отметки недели: последние семь дней уже есть в состоянии, прошлые недели догружаются. */
function useWeekMarks(back: number): HabitMarks | undefined {
  const { dayDate, habits } = useToday().state;
  const days = weekDays(dayDate, back);
  const { data } = useRemote<HabitMarks>(back > 0 ? marksPath(days[0], days[6]) : null);
  if (back > 0) return data;
  return Object.fromEntries(habits.map(({ id, past }) => [id, days.filter((_, i) => past[i])]));
}

/**
 * Неделя на экране привычек и выбранный в ней день. Отметка прошлого дня видна сразу,
 * сервер её догоняет.
 */
export function useHabitWeek() {
  const { state, act, send, showToast } = useToday();
  const { dayDate, habits } = state;
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, boolean>>({});

  const marks = useWeekMarks(back);
  const days = weekDays(dayDate, back);
  const day = picked ?? dayDate;

  function isDone(habit: TodayHabit, at: string, known = marks): boolean {
    const own = local[`${habit.id}/${at}`];
    if (own !== undefined) return own;
    if (at === dayDate) return habit.done;
    return known?.[habit.id]?.includes(at) ?? false;
  }
  const isRest = (habit: TodayHabit, at: string) => !isDue(habit, at);
  /** В выходной привычки, до начала и после срока отмечать нечего. Снять отметку можно всегда. */
  const isLocked = (habit: TodayHabit, at: string) => isRest(habit, at) && !isDone(habit, at);

  async function mark(habit: TodayHabit, at: string) {
    const done = !isDone(habit, at);
    if (at === dayDate) return act("POST", `/api/habits/${habit.id}/check`, tapBody(habit));
    const key = `${habit.id}/${at}`;
    setLocal((current) => ({ ...current, [key]: done }));
    const error = await send("POST", `/api/habits/${habit.id}/days`, { day: at, done });
    if (error) showToast({ id: "habit", title: error, tone: "error" });
    await reloadAll("/api/habits/marks");
    void reload(`/api/habits/${habit.id}`);
    setLocal((current) =>
      Object.fromEntries(Object.entries(current).filter(([item]) => item !== key)),
    );
  }

  /** Какая часть нужных в этот день привычек отмечена. До появления привычки её не ждём. */
  function shareOf(at: string, known = marks): number {
    const due = habits.filter(
      (habit) => (isAwaited(habit, at) && at >= (habit.since ?? "")) || isDone(habit, at, known),
    );
    return due.length ? due.filter((habit) => isDone(habit, at, known)).length / due.length : 0;
  }

  /** Прошлая неделя открывается на том же дне недели, нынешняя — на сегодня. */
  function show(next: number) {
    const place = Math.min(MAX_BACK, Math.max(0, next));
    setBack(place);
    setPicked(place === 0 ? null : addDays(day, 7 * (back - place)));
  }

  return {
    days,
    day,
    today: dayDate,
    back,
    loading: !marks,
    isDone,
    shareOf,
    isRest,
    isLocked,
    mark: (habit: TodayHabit, at: string) => void mark(habit, at),
    show,
    /** Открывает любой день вместе с его неделей. */
    pick(at: string) {
      setBack(Math.floor((Date.parse(dayDate) - Date.parse(at)) / (7 * DAY_MS)));
      setPicked(at === dayDate ? null : at);
    },
    reset() {
      setBack(0);
      setPicked(null);
    },
  };
}

export type HabitWeek = ReturnType<typeof useHabitWeek>;

const R = 13;
const LENGTH = 2 * Math.PI * R;

/** Число в кольце: сколько из нужного в этот день сделано. Размер задаёт экран. */
export function DayRing({
  day,
  week,
  marks,
  className,
}: {
  day: string;
  week: HabitWeek;
  marks?: HabitMarks;
  className: string;
}) {
  const share = week.shareOf(day, marks);
  const picked = day === week.day;
  return (
    <span
      className={`relative grid place-items-center rounded-full tabular-nums transition-colors ${className} ${
        picked
          ? "bg-foreground/12 font-bold text-foreground"
          : day === week.today
            ? "font-semibold text-primary"
            : "text-muted group-hover/day:text-foreground"
      }`}
    >
      <svg aria-hidden viewBox="0 0 28 28" className="absolute inset-0 -rotate-90" fill="none">
        <circle cx="14" cy="14" r={R} strokeWidth="1.5" className="stroke-foreground/8" />
        {share > 0 && (
          <circle
            cx="14"
            cy="14"
            r={R}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - share)}
            className="stroke-done/70 transition-[stroke-dashoffset] duration-300"
          />
        )}
      </svg>
      {Number(day.slice(8))}
    </span>
  );
}

/** День недели: название и кольцо. Нажал — список за этот день. */
function DayButton({ day, week, marks }: { day: string; week: HabitWeek; marks?: HabitMarks }) {
  const picked = day === week.day;
  return (
    <button
      type="button"
      aria-pressed={picked}
      aria-label={formatDay(day)}
      title={formatDay(day)}
      onClick={() => week.pick(day)}
      className="group/day flex flex-col items-center gap-1 text-[0.6875rem] leading-none max-md:flex-1 max-md:gap-1.5 md:w-7"
    >
      <span className={picked ? "font-semibold text-foreground" : "text-muted"}>
        {weekdayNames()[weekdayOf(day) - 1]}
      </span>
      <DayRing
        day={day}
        week={week}
        marks={marks}
        className="size-7 max-md:size-10 max-md:text-sm"
      />
    </button>
  );
}

/** Дни над клетками на компьютере: колонки совпадают, стрелки листают недели. */
export function WeekHead({ week }: { week: HabitWeek }) {
  const arrow = (to: number, label: string, path: string, disabled: boolean) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => week.show(to)}
      className="grid size-7 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:text-foreground disabled:opacity-25"
    >
      <Icon path={path} className="size-3.5" />
    </button>
  );
  return (
    <div className="flex items-end gap-1 pr-8">
      {arrow(week.back + 1, t("Неделя назад"), ICONS.back, week.back >= MAX_BACK)}
      {week.days.map((day) => (
        <DayButton key={day} day={day} week={week} />
      ))}
      {arrow(week.back - 1, t("Неделя вперёд"), ICONS.next, week.back === 0)}
    </div>
  );
}

/** Сколько ждать после прокрутки, прежде чем считать, что лента остановилась. */
const SETTLE_MS = 90;

/** Недели на телефоне: лента, которую листают пальцем, как в приложениях привычек. */
export function WeekStrip({ week }: { week: HabitWeek }) {
  const strip = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { back } = week;
  const shownIn = (box: HTMLElement) => MAX_BACK - Math.round(box.scrollLeft / box.clientWidth);

  // День выбрали в календаре — лента встаёт на его неделю.
  useLayoutEffect(() => {
    const box = strip.current;
    if (box && shownIn(box) !== back) box.scrollLeft = (MAX_BACK - back) * box.clientWidth;
  }, [back]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div
      ref={strip}
      role="group"
      aria-label={t("Недели")}
      onScroll={(event) => {
        const box = event.currentTarget;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          const next = shownIn(box);
          if (next !== back) week.show(next);
        }, SETTLE_MS);
      }}
      className="-mx-4 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {WEEKS.map((item) => (
        <div key={item} className="flex h-15 w-full shrink-0 snap-center snap-always px-3">
          {Math.abs(item - back) <= 1 && <WeekPage back={item} week={week} />}
        </div>
      ))}
    </div>
  );
}

function WeekPage({ back, week }: { back: number; week: HabitWeek }) {
  const marks = useWeekMarks(back);
  return weekDays(week.today, back).map((day) => (
    // Пока неделя грузится, пустые кольца честнее чужих.
    <DayButton key={day} day={day} week={week} marks={marks ?? NONE} />
  ));
}

const NONE: HabitMarks = {};

/** Месяц целиком: кольцо у каждого дня, нажал — открылся этот день. */
export function HabitCalendar({ week, onPick }: { week: HabitWeek; onPick: () => void }) {
  const [month, setMonth] = useState(week.day.slice(0, 7));
  const oldest = addDays(week.today, -7 * MAX_BACK - 6);
  const end = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const { data } = useRemote<HabitMarks>(
    marksPath(`${month}-01`, end < week.today ? end : week.today),
  );
  return (
    <div className={`transition-opacity ${data ? "" : "opacity-60"}`}>
      <Month
        month={month}
        first={oldest.slice(0, 7)}
        last={week.today.slice(0, 7)}
        onMonth={setMonth}
      >
        {(day) => (
          <button
            key={day}
            type="button"
            aria-pressed={day === week.day}
            aria-label={formatDay(day)}
            disabled={day > week.today || day < oldest}
            onClick={() => {
              week.pick(day);
              onPick();
            }}
            className="group/day grid place-items-center disabled:opacity-35"
          >
            <DayRing
              day={day}
              week={week}
              marks={data ?? NONE}
              className="size-8 text-xs max-md:size-11 max-md:text-sm"
            />
          </button>
        )}
      </Month>
    </div>
  );
}

/**
 * Неделя привычки: клетка отмечает свой день, выбранный день — крупное кольцо, главная отметка строки. Не сделал — пустая, пропустил — черта,
 * выходной — точка.
 */
export function WeekCells({ habit, week }: { habit: TodayHabit; week: HabitWeek }) {
  return (
    <div
      role="group"
      aria-label={t("Неделя: {0}", habit.name)}
      className={`flex gap-1 transition-opacity ${week.loading ? "opacity-40" : ""}`}
    >
      {week.days.map((day) => {
        const done = week.isDone(habit, day);
        const rest = week.isRest(habit, day);
        // У «раз в неделю» дни любые: пустой — не прогул, но отметить его можно.
        const free = rest || (timesOf(habit.weekdays) !== null && day < week.today);
        const skipped = !done && isSkipped(habit, day);
        const today = day === week.today;
        if (day === week.day && !skipped && !week.isLocked(habit, day)) {
          return (
            <button
              key={day}
              type="button"
              aria-pressed={done}
              aria-label={
                done ? t("Снять отметку: {0}", habit.name) : t("Отметить: {0}", habit.name)
              }
              title={(today && linkedTitle(habit, day)) || formatDay(day)}
              onClick={() => week.mark(habit, day)}
              // Нажимается шире, чем видно: это самая частая кнопка экрана.
              className="group/check relative grid size-7 scale-115 place-items-center rounded-full transition-transform duration-200 before:absolute before:-inset-x-0.5 before:-inset-y-3 hover:scale-125 active:scale-100"
            >
              <HabitCheck
                done={done}
                progress={
                  today && habit.goal ? { amount: amountOf(habit), goal: habit.goal } : undefined
                }
              />
            </button>
          );
        }
        const label = skipped ? `${formatDay(day)} · ${t("Пропуск")}` : formatDay(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={done}
            aria-label={label}
            title={label}
            disabled={week.isLocked(habit, day)}
            onClick={() => week.mark(habit, day)}
            className={`grid size-7 place-items-center rounded-lg transition-colors duration-200 ${
              done
                ? "bg-done/20 text-done enabled:hover:bg-done/30"
                : free && !skipped
                  ? "text-foreground/20 enabled:hover:bg-foreground/12"
                  : skipped
                    ? "bg-foreground/5 text-muted enabled:hover:bg-foreground/12"
                    : "bg-foreground/5 text-transparent enabled:hover:bg-foreground/12"
            } ${day === week.day ? "ring-1 ring-foreground/20 ring-inset" : ""}`}
          >
            {free && !done && !skipped ? (
              <span className="size-1 rounded-full bg-current" />
            ) : skipped ? (
              <Icon path="M4.5 8h7" className="size-3.5" />
            ) : !done && habit.goal && today && amountOf(habit) > 0 ? (
              // Сегодня цель набирается: на месте галочки — сколько уже есть.
              <span className="text-[0.625rem] font-bold text-foreground tabular-nums">
                {amountOf(habit)}
              </span>
            ) : (
              <Icon path={ICONS.check} className="size-3.5 [stroke-width:2.2]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
