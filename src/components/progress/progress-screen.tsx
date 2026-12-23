"use client";

import { withEmoji } from "@/lib/rules/emoji";
import { dateLocale, t } from "@/lib/i18n";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CAPS, Capsules, Legend, PlotTitle } from "@/components/chart";
import { GameIcon } from "@/components/game-icon";
import { Icon, ICONS } from "@/components/icon";
import { Loading } from "@/components/people/people-page";
import { useRemote } from "@/components/people/remote";
import { Check } from "@/components/today/check";
import { formatDay, formatDayRange, formatDuration, formatPoints } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { gameTitle } from "@/lib/games";
import type { DayDetails } from "@/lib/progress/types";
import {
  dayColor,
  monthGrid,
  shiftMonth,
  type ClosedDay,
  type DayColor,
  type Week,
} from "@/lib/rules/progress";
import { weekAdvice, type WeekReview } from "@/lib/rules/week";

const COLORS: Record<DayColor, { label: string; dot: string }> = {
  green: {
    get label() {
      return t("Хороший день");
    },
    dot: "bg-done",
  },
  yellow: {
    get label() {
      return t("Меньше цели");
    },
    dot: "bg-mid",
  },
  red: {
    get label() {
      return t("Мимо");
    },
    dot: "bg-late",
  },
  gray: {
    get label() {
      return t("Отдых");
    },
    dot: "bg-foreground/35",
  },
};
const MAX_TASKS = 6;
const CHART = 132;
const LINES = 2;

const date = (day: string) => new Date(`${day}T00:00:00Z`);
const shortDate = () =>
  new Intl.DateTimeFormat(dateLocale(), {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });

type Day = ClosedDay & { day_date: string };

/** Эта неделя, календарь, выбранный день и фокус с играми за полтора месяца. */
export function ProgressScreen({
  month,
  days,
  week,
  weeks,
  day = null,
}: {
  month: string;
  /** Открытый ссылкой день. */
  day?: string | null;
  days: Day[];
  week: WeekReview;
  weeks: Week[];
}) {
  const { dayDate } = useToday().state;
  const last = days
    .map((day) => day.day_date)
    .toSorted()
    .at(-1);
  const [picked, setPicked] = useState<string | null>(day);
  // В другом месяце прежний выбор не виден, поэтому показываем последний день этого.
  const selected = picked?.startsWith(month) ? picked : dayDate.startsWith(month) ? dayDate : last;

  return (
    <div className="flex flex-col gap-10">
      <ThisWeek week={week} />
      <div className="grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-2">
        <Calendar
          month={month}
          today={dayDate}
          days={days}
          selected={selected ?? null}
          onSelect={setPicked}
        />
        {selected ? (
          <DayPanel
            key={selected}
            day={selected}
            closed={days.find((day) => day.day_date === selected)}
          />
        ) : (
          <p className="py-12 text-center text-muted">{t("В этом месяце записей нет")}</p>
        )}
      </div>
      <Weeks weeks={weeks} />
    </div>
  );
}

/** Итоги недели отдельной плашкой: фокус, игры и во что играл. */
function ThisWeek({ week }: { week: WeekReview }) {
  const advice = weekAdvice(week);
  return (
    <section aria-label={t("Эта неделя")} className="card snow-cap p-5 md:p-6">
      <h2 className="section-title">{t("Эта неделя")}</h2>
      <div
        className={`mt-5 grid grid-cols-1 gap-x-12 gap-y-7 sm:grid-cols-2 ${
          week.games.length > 0 ? "lg:grid-cols-3" : ""
        }`}
      >
        <Compare
          name={t("Фокус")}
          now={week.focusMinutes}
          before={week.focusBefore}
          color={CAPS.primary}
        />
        <Compare
          name={t("Игры")}
          now={week.playedMinutes}
          before={week.playedBefore}
          color={CAPS.glow}
        />
        {week.games.length > 0 && (
          <div className="sm:max-lg:col-span-2">
            <h3 className="group-title mb-3">{t("Во что играл")}</h3>
            <Games games={week.games} />
          </div>
        )}
      </div>
      {advice.map((text) => (
        <p key={text} className="mt-5 text-sm text-muted">
          {text}
        </p>
      ))}
    </section>
  );
}

/** Число и две полосы: эта неделя и вся прошлая в одном масштабе. */
function Compare({
  name,
  now,
  before,
  color,
}: {
  name: string;
  now: number;
  before: number;
  color: string;
}) {
  const longest = Math.max(now, before, 1);
  return (
    <div>
      <h3 className="group-title">{name}</h3>
      <p className="mt-1 text-3xl leading-tight font-extrabold tabular-nums">
        {formatDuration(now)}
      </p>
      <div aria-hidden className="mt-4 flex flex-col gap-1.5">
        {[
          { key: "now", minutes: now, tone: `h-2.5 ${color}` },
          { key: "before", minutes: before, tone: "h-1.5 bg-foreground/20" },
        ].map(({ key, minutes, tone }) => (
          <span
            key={key}
            style={{ width: `${(minutes / longest) * 100}%` }}
            className={`rounded-full ${tone}`}
          />
        ))}
      </div>
      <p className="mt-2 text-sm text-muted tabular-nums">
        {before > 0 ? t("{0} за всю прошлую", formatDuration(before)) : t("На прошлой не было")}
      </p>
    </div>
  );
}

const ARROW = "icon-btn";

function Calendar({
  month,
  today,
  days,
  selected,
  onSelect,
}: {
  month: string;
  today: string;
  days: Day[];
  selected: string | null;
  onSelect: (day: string) => void;
}) {
  const byDate = new Map(days.map((day) => [day.day_date, day]));
  const title = new Intl.DateTimeFormat(dateLocale(), {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  })
    .format(date(`${month}-01`))
    .replace(t(" г."), "");

  return (
    <section aria-label={t("Календарь")} className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-1">
        <h2 className="section-title flex-1 first-letter:uppercase">{title}</h2>
        <Link
          href={`/progress?month=${shiftMonth(month, -1)}`}
          scroll={false}
          aria-label={t("Предыдущий месяц")}
          className={ARROW}
        >
          <Icon path={ICONS.back} />
        </Link>
        {month < today.slice(0, 7) ? (
          <Link
            href={`/progress?month=${shiftMonth(month, 1)}`}
            scroll={false}
            aria-label={t("Следующий месяц")}
            className={ARROW}
          >
            <Icon path={ICONS.next} />
          </Link>
        ) : (
          <span aria-hidden className={`${ARROW} pointer-events-none opacity-30`}>
            <Icon path={ICONS.next} />
          </span>
        )}
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-xs text-muted">
        {[t("пн"), t("вт"), t("ср"), t("чт"), t("пт"), t("сб"), t("вс")].map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-y-1">
        {monthGrid(month).map((day, index) => {
          if (!day) return <li key={`empty-${index}`} aria-hidden />;
          const closed = byDate.get(day);
          const color = closed && COLORS[dayColor(closed)];
          const number = Number(day.slice(8));
          return (
            <li key={day} className="grid place-items-center">
              <button
                type="button"
                disabled={day > today}
                aria-pressed={day === selected}
                aria-current={day === today ? "date" : undefined}
                aria-label={`${shortDate().format(date(day))}${color ? `: ${color.label}` : ""}`}
                title={color?.label}
                onClick={() => onSelect(day)}
                className={`flex h-10 w-full max-w-12 flex-col items-center justify-center gap-1 rounded-control text-sm font-semibold tabular-nums transition-colors enabled:hover:bg-foreground/8 disabled:text-muted/40 aria-pressed:bg-foreground/12 ${
                  day === today ? "font-extrabold text-primary" : ""
                }`}
              >
                {number}
                <span aria-hidden className={`size-1.5 rounded-full ${color ? color.dot : ""}`} />
              </button>
            </li>
          );
        })}
      </ol>
      <Legend
        items={Object.entries(COLORS).map(([color, { label, dot }]) => {
          const count = days.filter((day) => dayColor(day) === color).length;
          return [dot, count > 0 ? `${label}: ${count}` : label];
        })}
      />
    </section>
  );
}

/** Что было в выбранный день. */
function DayPanel({ day, closed }: { day: string; closed: Day | undefined }) {
  const { dayDate, points } = useToday().state;
  const { data, error } = useRemote<DayDetails>(`/api/day/${day}`);
  const isToday = day === dayDate;
  const total = isToday ? points.total : (closed?.points ?? data?.points ?? null);
  const focus = data?.records.reduce((sum, { minutes }) => sum + minutes, 0) ?? 0;
  const played = data?.games.reduce((sum, { minutes }) => sum + minutes, 0) ?? 0;
  const empty =
    data && !data.sleep && !focus && !played && !data.tasks.length && !data.habits.length;

  return (
    <section
      aria-label={t("Выбранный день")}
      className="flex min-w-0 flex-col gap-4 card p-5 md:p-6 lg:min-h-92"
    >
      <div className="flex min-h-9 items-center justify-between gap-4">
        <h2 className="section-title first-letter:uppercase">
          {isToday ? t("Сегодня") : formatDay(day)}
        </h2>
        {total !== null && <p className="font-bold tabular-nums">{formatPoints(total)}</p>}
      </div>
      {!data && <Loading error={error} />}
      {empty && (
        <p className="text-muted">{data.rest ? t("День отдыха") : t("В этот день пусто")}</p>
      )}
      {data && !empty && (
        <>
          <dl className="grid grid-cols-3 gap-4">
            <Fact name={t("Сон")}>
              {data.sleep?.minutes != null ? formatDuration(data.sleep.minutes) : "—"}
              {data.sleep?.bed && data.sleep.wake && (
                <span className="block text-sm font-normal text-muted">
                  {data.sleep.bed} – {data.sleep.wake}
                </span>
              )}
            </Fact>
            <Fact name={t("Фокус")}>{focus ? formatDuration(focus) : "—"}</Fact>
            <Fact name={t("Игры")}>{played ? formatDuration(played) : "—"}</Fact>
          </dl>
          {(data.tasks.length > 0 || data.habits.length > 0) && (
            <ul className="flex flex-col">
              {[
                ...data.tasks.map((task) => ({ ...task, name: task.title })),
                ...data.habits.map((habit) => ({ ...habit, name: withEmoji(habit) })),
              ]
                .slice(0, MAX_TASKS)
                .map(({ id, name }) => (
                  <li key={id} className="row-line relative flex items-center gap-3 py-2">
                    <Check done small round />
                    <span className="min-w-0 flex-1 truncate">{gameTitle(name)}</span>
                  </li>
                ))}
            </ul>
          )}
          {data.tasks.length + data.habits.length > MAX_TASKS && (
            <p className="text-sm text-muted">
              {t("и ещё {0}", data.tasks.length + data.habits.length - MAX_TASKS)}
            </p>
          )}
        </>
      )}
    </section>
  );
}

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div>
    <dt className="text-sm text-muted">{name}</dt>
    <dd className="text-lg leading-snug font-bold tabular-nums">{children}</dd>
  </div>
);

const Games = ({ games }: { games: { name: string; minutes: number }[] }) => (
  <ul className="flex flex-col gap-2.5">
    {games.slice(0, 4).map(({ name, minutes }) => (
      <li key={name} className="flex items-center gap-3">
        <GameIcon name={name} className="size-8" />
        <span className="min-w-0 flex-1 truncate">{gameTitle(name)}</span>
        <span className="font-bold tabular-nums">{formatDuration(minutes)}</span>
      </li>
    ))}
  </ul>
);

/** Фокус и игры по неделям, старые слева. */
function Weeks({ weeks }: { weeks: Week[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const longest = Math.max(0, ...weeks.flatMap(({ focus, games }) => [focus, games]));
  // Целые часы, чтобы подписи были короткими.
  const step = Math.max(60, Math.ceil(longest / 60 / LINES) * 60);
  const top = step * LINES;
  const at = (minutes: number) => 1 - minutes / top;
  const range = (week: Week) => formatDayRange(week.start, week.end);
  const week = weeks.find(({ start }) => start === picked);

  return (
    <section aria-label={t("По неделям")} className="flex min-w-0 flex-col gap-4">
      <PlotTitle title={t("Последние полтора месяца")}>
        {week && (
          <span className="tabular-nums">
            {t(
              "{0}: {1} и {2}",
              range(week),
              formatDuration(week.focus),
              formatDuration(week.games),
            )}
          </span>
        )}
      </PlotTitle>
      <Capsules
        label={t("Фокус и игры по неделям")}
        height={CHART}
        selected={picked}
        onSelect={setPicked}
        ticks={Array.from({ length: LINES + 1 }, (_, index) => ({
          at: at(index * step),
          label: index ? formatDuration(index * step) : "0",
        }))}
        columns={weeks
          .toSorted((a, b) => a.start.localeCompare(b.start))
          .map((item, index) => ({
            key: item.start,
            label: `${Number(item.start.slice(8))}.${item.start.slice(5, 7)}`,
            current: index === weeks.length - 1,
            title: t(
              "{0}: фокус {1}, игры {2}",
              range(item),
              formatDuration(item.focus),
              formatDuration(item.games),
            ),
            bars: (
              [
                ["focus", item.focus, CAPS.primary],
                ["games", item.games, CAPS.glow],
              ] as const
            ).map(([key, minutes, color]) => ({
              key,
              top: at(minutes),
              bottom: 1,
              color: minutes > 0 ? color : "invisible",
            })),
          }))}
      />
      <Legend
        items={[
          [CAPS.primary, t("фокус")],
          [CAPS.glow, t("игры")],
        ]}
      />
    </section>
  );
}
