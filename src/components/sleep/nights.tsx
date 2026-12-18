"use client";

import { dateLocale, t } from "@/lib/i18n";
import { useState } from "react";
import { CAPS, Capsules, Legend } from "@/components/chart";
import { formatDuration, formatShortDay } from "@/components/today/format";
import { minutesBetween, nightsAdvice, type Night } from "@/lib/rules/schedule";
import { addDays } from "@/lib/rules/time";

const DAYS = 7;
const HEIGHT = 220;
/** Время считается от полудня: так вечер и утро одной ночи идут подряд. */
const NOON = "12:00";
const STEP = 4 * 60;

const weekday = (day: string) =>
  new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", weekday: "short" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** Неделя сна: сверху число, под ним семь ночей. Нажал на ночь — число про неё. */
export function Nights({
  nights,
  goalMinutes,
  today,
}: {
  nights: Night[];
  goalMinutes: number;
  today: string;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index - DAYS + 1));
  const byDay = new Map(
    nights.flatMap(({ day, bed, wake, minutes }) => {
      if (!bed || !wake || minutes === null) return [];
      const from = minutesBetween(NOON, bed);
      return [[day, { bed, wake, minutes, from, to: from + minutes }] as const];
    }),
  );
  const full = days.flatMap((day) => byDay.get(day) ?? []);
  const average = full.length
    ? Math.round(full.reduce((sum, { minutes }) => sum + minutes, 0) / full.length)
    : null;

  if (average === null) {
    return (
      <p className="text-center text-muted">
        {t("Статистика появится после первой ночи: отметь отбой вечером и подъём утром")}
      </p>
    );
  }

  // Шкала подстраивается под ночи, чтобы столбцы не терялись в пустоте.
  const top = Math.floor(Math.min(11 * 60, ...full.map(({ from }) => from)) / STEP) * STEP;
  const bottom = Math.ceil(Math.max(20 * 60, ...full.map(({ to }) => to)) / STEP) * STEP;
  const at = (minutes: number) => (minutes - top) / (bottom - top);

  const night = picked ? byDay.get(picked) : undefined;
  const caption = picked ? formatShortDay(picked, today) : t("В среднем за неделю");
  const minutes = picked ? (night?.minutes ?? null) : average;

  return (
    <section
      aria-label={t("Неделя сна")}
      className="grid min-w-0 grid-cols-1 gap-x-14 gap-y-6 lg:grid-cols-[18rem_minmax(0,1fr)]"
    >
      <div>
        <p className="text-sm text-muted first-letter:uppercase">{caption}</p>
        <p className="mt-1 text-4xl leading-none font-extrabold tabular-nums">
          {minutes === null ? t("Нет данных") : formatDuration(minutes)}
        </p>
        <p className="mt-2 text-sm text-muted tabular-nums">
          {night ? `${night.bed} – ${night.wake}` : t("цель {0}", formatDuration(goalMinutes))}
        </p>
        <p className="mt-6 text-sm text-muted">{nightsAdvice(nights, goalMinutes)}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <Capsules
          label={t("Ночи по дням")}
          height={HEIGHT}
          selected={picked}
          onSelect={setPicked}
          ticks={Array.from({ length: (bottom - top) / STEP + 1 }, (_, index) => {
            const minute = top + index * STEP;
            return {
              at: at(minute),
              label: `${String((minute / 60 + 12) % 24).padStart(2, "0")}:00`,
            };
          })}
          columns={days.map((day) => {
            const item = byDay.get(day);
            return {
              key: day,
              label: weekday(day),
              current: day === today,
              title: `${weekday(day)}: ${
                item
                  ? `${item.bed} – ${item.wake}, ${formatDuration(item.minutes)}`
                  : t("не отмечено")
              }`,
              bars: item
                ? [
                    {
                      key: "night",
                      top: at(item.from),
                      bottom: at(item.to),
                      color: item.minutes >= goalMinutes ? CAPS.primary : CAPS.glow,
                    },
                  ]
                : [],
            };
          })}
        />
        <Legend
          items={[
            [CAPS.primary, t("цель есть")],
            [CAPS.glow, t("меньше цели")],
          ]}
        />
      </div>
    </section>
  );
}
