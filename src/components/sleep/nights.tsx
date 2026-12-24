"use client";

import { dateLocale, t } from "@/lib/i18n";
import { useState, type CSSProperties } from "react";
import { Legend } from "@/components/chart";
import { Icon, ICONS } from "@/components/icon";
import { formatDuration, formatShortDay } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { RECORD_DAYS } from "@/lib/rules/focus-record";
import {
  averageNight,
  minutesBetween,
  NOON,
  type Night,
  type SleepSchedule,
} from "@/lib/rules/schedule";
import { sleepDebt } from "@/lib/rules/sleep-plan";
import { addDays, isWeekend } from "@/lib/rules/time";
import { NightDialog } from "./night-dialog";

const DAYS = 7;
const WEEKS = 4;
const STEP = 4 * 60;
const ON_TIME = "bg-primary";
/** Не засчитанная — тем же цветом, но бледно: это та же ночь, а не тревога. */
const OFF_TIME = "bg-primary/30";

const weekday = (day: string) =>
  new Intl.DateTimeFormat(dateLocale(), { timeZone: "UTC", weekday: "short" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** Отрезок ночи в минутах от полудня. */
const spanOf = (bed: string, wake: string) => {
  const from = minutesBetween(NOON, bed);
  return { from, to: from + minutesBetween(bed, wake) };
};

/**
 * Одна карточка: числа недели строкой, под ними ночи на одной шкале времени: видно, где время скачет. Светлая полоса под каждой — график.
 * Незасчитанную ночь можно записать или поправить нажатием.
 */
export function Nights({
  nights,
  schedule,
  latency,
  today,
}: {
  nights: Night[];
  schedule: SleepSchedule;
  /** За сколько минут засыпает. */
  latency: number;
  today: string;
}) {
  const { state } = useToday();
  const [back, setBack] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);

  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, -index - 7 * back));
  const byDay = new Map(nights.map((night) => [night.day, night]));
  const week = days.flatMap((day) => byDay.get(day) ?? []);
  const usual = (day: string) => (isWeekend(day) ? schedule.weekend : schedule.weekday);
  const average = averageNight(week);
  const debt = sleepDebt(week, schedule.goalMinutes);

  // Шкала одна на всю неделю и подстраивается под самые ранние и поздние ночи.
  const spans = [
    ...days.map((day) => spanOf(usual(day).bed, usual(day).wake)),
    ...week.flatMap(({ bed, wake }) => (bed && wake ? [spanOf(bed, wake)] : [])),
  ];
  const start = Math.floor((Math.min(...spans.map(({ from }) => from)) - 30) / STEP) * STEP;
  const end = Math.ceil((Math.max(...spans.map(({ to }) => to)) + 30) / STEP) * STEP;
  const at = (minutes: number) => `${((minutes - start) / (end - start)) * 100}%`;
  const place = ({ from, to }: { from: number; to: number }): CSSProperties => ({
    left: at(from),
    width: `${((to - from) / (end - start)) * 100}%`,
  });
  const ticks = Array.from(
    { length: (end - start) / STEP + 1 },
    (_, index) => start + index * STEP,
  );

  /** Кнопкой эту ночь уже не отметить, а неделя ещё не прошла. */
  const canRecord = (day: string) =>
    day >= addDays(today, -RECORD_DAYS) &&
    !byDay.get(day)?.ok &&
    (day < today || state.sleep.status === "failed");

  const arrow = (to: number, label: string, path: string, disabled: boolean) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => setBack(to)}
      className="icon-btn disabled:opacity-25"
    >
      <Icon path={path} className="size-4" />
    </button>
  );

  return (
    <section aria-label={t("Ночи")} className="card flex min-w-0 flex-col overflow-hidden">
      <div className="flex items-center gap-1 px-4 pt-4 pb-3 md:px-5">
        <h2 className="section-title mr-auto">{t("Ночи")}</h2>
        {arrow(back + 1, t("Неделя назад"), ICONS.back, back === WEEKS - 1)}
        <span className="min-w-32 text-center text-sm text-muted tabular-nums">
          {formatShortDay(days[DAYS - 1], today, true)} – {formatShortDay(days[0], today, true)}
        </span>
        {arrow(back - 1, t("Неделя вперёд"), ICONS.next, back === 0)}
      </div>

      <dl className="grid grid-cols-2 border-y border-foreground/6 lg:grid-cols-4">
        <Figure name={t("В среднем")} value={average ? formatDuration(average.minutes) : "—"} />
        <Figure name={t("Недосып")} value={average ? formatDuration(debt) : "—"} />
        <Figure
          name={t("По графику")}
          value={t("{0} из {1}", week.filter(({ ok }) => ok).length, DAYS)}
        />
        <Figure name={t("Обычно")} value={average ? `${average.bed} – ${average.wake}` : "—"} />
      </dl>

      <div className="min-w-0 px-2 pt-3 pb-4 md:px-3">
        <ol>
          {days.map((day) => {
            const night = byDay.get(day);
            const { bed, wake } = night ?? {};
            const full = bed && wake;
            const text = full ? `${bed} – ${wake}` : bed ? `${bed} – ?` : t("не отмечено");
            const row = (
              <>
                <span
                  className={`truncate text-left text-sm first-letter:uppercase ${
                    day === today ? "font-bold" : "text-muted"
                  }`}
                >
                  {weekday(day)} <span className="tabular-nums">{Number(day.slice(8))}</span>
                </span>
                <span className="relative block h-full">
                  {ticks.map((tick) => (
                    <span
                      key={tick}
                      aria-hidden
                      style={{ left: at(tick) }}
                      className="absolute inset-y-0 w-px bg-foreground/6"
                    />
                  ))}
                  <span
                    aria-hidden
                    style={place(spanOf(usual(day).bed, usual(day).wake))}
                    className="absolute inset-y-1.5 rounded-full bg-foreground/7"
                  />
                  {full ? (
                    <span
                      style={place(spanOf(bed, wake))}
                      className={`@container absolute inset-y-1.5 rounded-full ${night?.ok ? ON_TIME : OFF_TIME}`}
                    >
                      <span
                        className={`hidden h-full items-center justify-between px-1.5 text-xs font-bold tabular-nums ${night?.ok ? "text-background" : ""} @min-[5rem]:flex @min-[8rem]:px-3`}
                      >
                        <span>{bed}</span>
                        <span>{wake}</span>
                      </span>
                    </span>
                  ) : (
                    <span
                      style={place(spanOf(usual(day).bed, usual(day).wake))}
                      className="absolute inset-y-0 flex items-center justify-center gap-1.5 text-xs whitespace-nowrap text-muted"
                    >
                      {canRecord(day) ? (
                        <>
                          <Icon path={ICONS.plus} className="size-3" />
                          <span className="font-bold opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 pointer-coarse:hidden">
                            {t("Записать")}
                          </span>
                        </>
                      ) : (
                        text
                      )}
                    </span>
                  )}
                </span>
                <span className="text-right text-sm font-bold whitespace-nowrap tabular-nums">
                  {full && night?.minutes != null && formatDuration(night.minutes)}
                </span>
              </>
            );
            const grid =
              "group grid h-10 w-full px-2 grid-cols-[3.25rem_minmax(0,1fr)_5.25rem] items-center gap-2 pointer-coarse:h-11";
            return (
              <li key={day}>
                {canRecord(day) ? (
                  <button
                    type="button"
                    title={text}
                    aria-label={t("{0}: {1}. Записать", formatShortDay(day, today), text)}
                    onClick={() => setEditing(day)}
                    className={`${grid} rounded-control transition-colors hover:bg-foreground/5`}
                  >
                    {row}
                  </button>
                ) : (
                  <div title={text} className={grid}>
                    {row}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <div aria-hidden className="mt-2 mr-25 ml-17 h-4 text-xs text-muted/80 tabular-nums">
          <div className="relative">
            {ticks.map((tick) => (
              <span key={tick} style={{ left: at(tick) }} className="absolute -translate-x-1/2">
                {String((tick / 60 + 12) % 24).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        </div>
        <div className="mt-4 ml-17">
          <Legend
            items={[
              [ON_TIME, t("вовремя")],
              [OFF_TIME, t("не засчитано")],
              ["bg-foreground/15", t("график")],
            ]}
          />
        </div>
      </div>
      {editing && (
        <NightDialog
          day={editing}
          night={byDay.get(editing)}
          usual={usual(editing)}
          latency={latency}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function Figure({ name, value }: { name: string; value: string }) {
  return (
    <div className="min-w-0 border-foreground/6 px-4 py-3.5 max-lg:nth-[-n+2]:border-b max-lg:odd:border-r md:px-5 lg:not-last:border-r">
      <dt className="text-sm text-muted">{name}</dt>
      <dd className="mt-0.5 text-lg leading-tight font-bold whitespace-nowrap tabular-nums md:text-xl">
        {value}
      </dd>
    </div>
  );
}
