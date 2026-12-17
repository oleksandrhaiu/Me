"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CAPS, Capsules, Legend, PlotTitle } from "@/components/chart";
import { GameIcon } from "@/components/game-icon";
import { Loading } from "@/components/people/people-page";
import { useRemote } from "@/components/people/remote";
import { Check } from "@/components/today/check";
import { formatDay, formatDuration, formatPoints } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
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
  green: { label: "Хороший день", dot: "bg-success" },
  yellow: { label: "Меньше цели", dot: "bg-amber" },
  red: { label: "Мимо", dot: "bg-danger" },
  gray: { label: "Отдых", dot: "bg-white/35" },
};
const MAX_TASKS = 6;
const CHART = 132;
const LINES = 2;

const date = (day: string) => new Date(`${day}T00:00:00Z`);
const shortDate = new Intl.DateTimeFormat("ru", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});

type Day = ClosedDay & { day_date: string };

/** Неделя числами, календарь, выбранный день и фокус с играми за полтора месяца. */
export function ProgressScreen({
  month,
  days,
  week,
  weeks,
}: {
  month: string;
  days: Day[];
  week: WeekReview;
  weeks: Week[];
}) {
  const { dayDate } = useToday().state;
  const last = days
    .map((day) => day.day_date)
    .toSorted()
    .at(-1);
  const [picked, setPicked] = useState<string | null>(null);
  // В другом месяце прежний выбор не виден, поэтому показываем последний день этого.
  const selected = picked?.startsWith(month) ? picked : dayDate.startsWith(month) ? dayDate : last;
  const good = days.filter((day) => dayColor(day) === "green").length;
  const advice = weekAdvice(week);

  return (
    <div className="flex flex-col gap-7">
      <dl className="grid grid-cols-3 gap-x-3 sm:gap-x-6">
        <Stat name="Фокус за неделю" note={`было ${formatDuration(week.focusBefore)}`}>
          {formatDuration(week.focusMinutes)}
        </Stat>
        <Stat name="Игры за неделю" note={`было ${formatDuration(week.playedBefore)}`}>
          {formatDuration(week.playedMinutes)}
        </Stat>
        <Stat name="Хороших дней" note="в этом месяце">
          {days.length ? `${good} из ${days.length}` : "0"}
        </Stat>
      </dl>
      {advice.length > 0 && (
        <div className="-mt-2 flex flex-col gap-1 text-sm text-muted">
          {advice.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-9 lg:grid-cols-2">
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
          <p className="py-12 text-center text-muted">В этом месяце записей нет</p>
        )}
      </div>
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-9 border-t border-white/8 pt-5 lg:grid-cols-2">
        <Weeks weeks={weeks} />
        {week.games.length > 0 && (
          <section aria-label="Игры за неделю" className="flex flex-col gap-3">
            <PlotTitle title="Во что на этой неделе" />
            <Games games={week.games} />
          </section>
        )}
      </div>
    </div>
  );
}

function Stat({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-xs text-muted sm:text-sm">{name}</dt>
      <dd className="mt-1">
        <span className="block text-lg leading-tight font-extrabold tabular-nums sm:text-3xl">
          {children}
        </span>
        <span className="block text-xs text-muted tabular-nums sm:text-sm">{note}</span>
      </dd>
    </div>
  );
}

const ARROW =
  "grid size-9 place-items-center rounded-lg text-xl text-muted transition-colors hover:bg-white/7 hover:text-foreground";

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
  const title = new Intl.DateTimeFormat("ru", { timeZone: "UTC", month: "long", year: "numeric" })
    .format(date(`${month}-01`))
    .replace(" г.", "");

  return (
    <section aria-label="Календарь" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-1">
        <h2 className="flex-1 text-lg font-bold first-letter:uppercase">{title}</h2>
        <Link
          href={`/progress?month=${shiftMonth(month, -1)}`}
          scroll={false}
          aria-label="Предыдущий месяц"
          className={ARROW}
        >
          ‹
        </Link>
        {month < today.slice(0, 7) ? (
          <Link
            href={`/progress?month=${shiftMonth(month, 1)}`}
            scroll={false}
            aria-label="Следующий месяц"
            className={ARROW}
          >
            ›
          </Link>
        ) : (
          <span aria-hidden className={`${ARROW} pointer-events-none opacity-30`}>
            ›
          </span>
        )}
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-xs text-muted">
        {["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((name) => (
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
                aria-label={`${shortDate.format(date(day))}${color ? `: ${color.label}` : ""}`}
                title={color?.label}
                onClick={() => onSelect(day)}
                className={`flex h-10 w-full max-w-12 flex-col items-center justify-center gap-1 rounded-control text-sm font-semibold tabular-nums transition-colors enabled:hover:bg-white/7 disabled:text-muted/40 aria-pressed:bg-white/12 ${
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
      <Legend items={Object.values(COLORS).map(({ label, dot }) => [dot, label])} />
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
    <section aria-label="Выбранный день" className="flex min-w-0 flex-col gap-4 lg:min-h-80">
      <div className="flex min-h-9 items-center justify-between gap-4">
        <h2 className="text-lg font-bold first-letter:uppercase">
          {isToday ? "Сегодня" : formatDay(day)}
        </h2>
        {total !== null && <p className="font-bold tabular-nums">{formatPoints(total)}</p>}
      </div>
      {!data && <Loading error={error} />}
      {empty && <p className="text-muted">{data.rest ? "День отдыха" : "В этот день пусто"}</p>}
      {data && !empty && (
        <>
          <dl className="grid grid-cols-3 gap-4">
            <Fact name="Сон">
              {data.sleep?.minutes != null ? formatDuration(data.sleep.minutes) : "—"}
              {data.sleep?.bed && data.sleep.wake && (
                <span className="block text-sm font-normal text-muted">
                  {data.sleep.bed} – {data.sleep.wake}
                </span>
              )}
            </Fact>
            <Fact name="Фокус">{focus ? formatDuration(focus) : "—"}</Fact>
            <Fact name="Игры">{played ? formatDuration(played) : "—"}</Fact>
          </dl>
          {(data.tasks.length > 0 || data.habits.length > 0) && (
            <ul className="flex flex-col">
              {[...data.tasks.map((task) => ({ ...task, name: task.title })), ...data.habits]
                .slice(0, MAX_TASKS)
                .map(({ id, name }, index) => (
                  <li key={id} className="row-line relative flex items-center gap-3 py-2">
                    <Check done small round={index >= data.tasks.length} />
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                  </li>
                ))}
            </ul>
          )}
          {data.tasks.length + data.habits.length > MAX_TASKS && (
            <p className="text-sm text-muted">
              и ещё {data.tasks.length + data.habits.length - MAX_TASKS}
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
        <span className="min-w-0 flex-1 truncate">{name}</span>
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
  const range = (week: Week) => shortDate.formatRange(date(week.start), date(week.end));
  const week = weeks.find(({ start }) => start === picked);

  return (
    <section aria-label="По неделям" className="flex min-w-0 flex-col gap-4">
      <PlotTitle title="По неделям">
        {week && (
          <span className="tabular-nums">
            {range(week)}: {formatDuration(week.focus)} и {formatDuration(week.games)}
          </span>
        )}
      </PlotTitle>
      <Capsules
        label="Фокус и игры по неделям"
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
            title: `${range(item)}: фокус ${formatDuration(item.focus)}, игры ${formatDuration(item.games)}`,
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
          [CAPS.primary, "фокус"],
          [CAPS.glow, "игры"],
        ]}
      />
    </section>
  );
}
