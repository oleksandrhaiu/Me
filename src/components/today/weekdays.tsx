"use client";

import { plural, t } from "@/lib/i18n";
import { formatDays } from "@/components/people/streak";
import {
  daysBetween,
  timesOf,
  type Period,
  type Schedule,
  type Weekdays,
} from "@/lib/rules/habit-days";
import { isSkipped, weekCount } from "@/lib/rules/habit-week";
import type { TodayHabit } from "@/lib/today/types";
import { formatDate } from "./format";

export const weekdayNames = () => [t("Пн"), t("Вт"), t("Ср"), t("Чт"), t("Пт"), t("Сб"), t("Вс")];

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];

function daysLabel(weekdays: Weekdays): string {
  if (weekdays === null || weekdays.length === 7) return t("Каждый день");
  const text = weekdays.join();
  if (text === "1,2,3,4,5") return t("По будням");
  if (text === "6,7") return t("По выходным");
  const names = weekdayNames();
  return weekdays.map((day) => names[day - 1]).join(", ") || "—";
}

/** Расписание словами: «Каждый день», «Пн, Ср, Пт», «Пн, Ср · Вт, Чт», «Раз в 3 дня». */
export function scheduleLabel(schedule: Schedule): string {
  if (schedule === null || Array.isArray(schedule)) return daysLabel(schedule);
  if ("weeks" in schedule) return schedule.weeks.map(daysLabel).join(" · ");
  if ("times" in schedule) return t("{0} в неделю", plural(schedule.times, "раз|раза|раз"));
  if (schedule.every === 2) return t("Через день");
  return t("Раз в {0}", plural(schedule.every, "день|дня|дней"));
}

/** То же в строке списка: пропуск или сколько раз отмечена на этой неделе. */
export function planLabel(habit: TodayHabit, today: string): string {
  if (!habit.done && isSkipped(habit, today)) return t("Сегодня пропуск");
  const times = timesOf(habit.weekdays);
  if (times === null) return scheduleLabel(habit.weekdays);
  return t("{0} из {1} на этой неделе", weekCount(habit, today), times);
}

/** Стрик словами: дни, а у «раз в неделю» — недели. */
export const formatRun = (habit: TodayHabit, run: number): string =>
  timesOf(habit.weekdays) === null ? formatDays(run) : plural(run, "неделя|недели|недель");

/** Где привычка между началом и сроком: «Начнётся 5 янв.», «День 12 из 30». null — сказать нечего. */
export function periodLabel({ starts, ends }: Period, today: string): string | null {
  if (starts && today < starts) return t("Начнётся {0}", formatDate(starts));
  if (!starts || !ends) return null;
  if (today > ends) return t("Закончилась {0}", formatDate(ends));
  return t("День {0} из {1}", daysBetween(starts, today) + 1, daysBetween(starts, ends) + 1);
}

/** Привычка идёт: уже началась, и срок не вышел. */
export const isRunning = ({ starts, ends }: Period, today: string) =>
  !(starts && today < starts) && !(ends && today > ends);

/** Напоминания строкой: до трёх — сами времена, больше — сколько их. */
export const remindsLabel = ({ reminds = [] }: Pick<TodayHabit, "reminds">): string =>
  reminds.length > 3
    ? plural(reminds.length, "напоминание|напоминания|напоминаний")
    : reminds.join(", ");

/** Семь кружков с понедельника: какие дни нужна привычка. */
export function WeekdayPicker({
  label = t("Дни недели"),
  value,
  onChange,
}: {
  label?: string;
  value: number[];
  onChange: (value: number[]) => void;
}) {
  const names = weekdayNames();
  return (
    <div role="group" aria-label={label} className="flex justify-between gap-1">
      {ALL_DAYS.map((day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            onClick={() =>
              onChange(on ? value.filter((item) => item !== day) : [...value, day].toSorted())
            }
            className={`grid size-9 place-items-center rounded-full text-xs font-semibold transition-colors pointer-coarse:size-11 ${
              on
                ? "bg-primary/25 text-foreground"
                : "bg-foreground/6 text-muted hover:bg-foreground/12 hover:text-foreground"
            }`}
          >
            {names[day - 1]}
          </button>
        );
      })}
    </div>
  );
}
