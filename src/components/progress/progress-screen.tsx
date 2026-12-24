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
import { Unfold } from "@/components/unfold";
import { hasGames } from "@/lib/rules/prefs";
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

/** Чем был день, словами: в подсказке и для чтения с экрана. Цветом в календаре отмечен только хороший. */
const dayLabel = (color: DayColor) =>
  ({
    green: t("Хороший день"),
    yellow: t("Меньше цели"),
    red: t("Мимо"),
    gray: t("Отдых"),
  })[color];
/** Сколько сделанного видно сразу. */
const FIRST = 3;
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

/** Эта неделя двумя числами, календарь и выбранный день. Графики и игры — под «Подробнее». */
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
    <div className="flex flex-col gap-4">
      <ThisWeek week={week} weeks={weeks} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
    </div>
  );
}

/** Итоги недели: два числа. Во что играл, совет и шесть недель графиком — по нажатию. */
function ThisWeek({ week, weeks }: { week: WeekReview; weeks: Week[] }) {
  const { prefs } = useToday().state;
  const [open, setOpen] = useState(false);
  const games = hasGames(prefs.pointsMode);
  return (
    <section aria-label={t("Эта неделя")} className="card snow-cap p-4 md:p-5">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="section-title">{t("Эта неделя")}</h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="-mr-2 flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground pointer-coarse:min-h-11"
        >
          {open ? t("Свернуть") : t("Подробнее")}
          <Icon
            path={ICONS.next}
            className={`size-3 transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`}
          />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-4">
        <Compare name={t("Фокус")} now={week.focusMinutes} before={week.focusBefore} />
        {games && <Compare name={t("Игры")} now={week.playedMinutes} before={week.playedBefore} />}
      </div>
      <Unfold show={open}>
        <div className="mt-5 flex flex-col gap-7 border-t border-foreground/6 pt-5">
          {weekAdvice(week).map((text) => (
            <p key={text} className="text-sm text-muted">
              {text}
            </p>
          ))}
          {games && week.games.length > 0 && (
            <div className="max-w-md">
              <h3 className="group-title mb-3">{t("Во что играл")}</h3>
              <Games games={week.games} />
            </div>
          )}
          <Weeks weeks={weeks} />
        </div>
      </Unfold>
    </section>
  );
}

/** Число этой недели и тихо прошлая рядом. */
function Compare({ name, now, before }: { name: string; now: number; before: number }) {
  return (
    <div>
      <h3 className="text-sm text-muted">{name}</h3>
      <p className="text-2xl leading-tight font-extrabold tabular-nums">{formatDuration(now)}</p>
      {before > 0 && (
        <p className="mt-0.5 text-sm text-muted tabular-nums">
          {t("на прошлой {0}", formatDuration(before))}
        </p>
      )}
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
  const good = days.filter((day) => dayColor(day) === "green").length;
  const byDate = new Map(days.map((day) => [day.day_date, day]));
  const title = new Intl.DateTimeFormat(dateLocale(), {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  })
    .format(date(`${month}-01`))
    .replace(t(" г."), "");

  return (
    <section aria-label={t("Календарь")} className="card flex min-w-0 flex-col gap-3 p-4 md:p-5">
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
          const color = closed && dayColor(closed);
          const number = Number(day.slice(8));
          return (
            <li key={day} className="grid place-items-center">
              <button
                type="button"
                disabled={day > today}
                aria-pressed={day === selected}
                aria-current={day === today ? "date" : undefined}
                aria-label={`${shortDate().format(date(day))}${color ? `: ${dayLabel(color)}` : ""}`}
                title={color && dayLabel(color)}
                onClick={() => onSelect(day)}
                className={`grid size-10 place-items-center rounded-full text-sm font-semibold tabular-nums transition-colors disabled:text-muted/40 aria-pressed:ring-2 aria-pressed:ring-foreground/35 ${
                  color === "green"
                    ? "bg-done/25 text-foreground enabled:hover:bg-done/35"
                    : "enabled:hover:bg-foreground/8"
                } ${day === today ? "font-extrabold" : ""}`}
              >
                {number}
              </button>
            </li>
          );
        })}
      </ol>
      {good > 0 && (
        <p className="flex items-center gap-2 text-sm text-muted tabular-nums">
          <span aria-hidden className="size-2 rounded-full bg-done" />
          {t("Хороших дней: {0}", good)}
        </p>
      )}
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
  const [open, setOpen] = useState(false);
  const done = data
    ? [
        ...data.tasks.map(({ id, title }) => ({ id, name: title })),
        ...data.habits.map((habit) => ({ id: habit.id, name: withEmoji(habit) })),
      ]
    : [];
  const row = ({ id, name }: { id: string; name: string }) => (
    <li key={id} className="row-line relative flex items-center gap-3 py-2">
      <Check done small round />
      <span className="min-w-0 flex-1 truncate">{gameTitle(name)}</span>
    </li>
  );
  const empty =
    data && !data.sleep && !focus && !played && !data.tasks.length && !data.habits.length;

  return (
    <section
      aria-label={t("Выбранный день")}
      className="card flex min-w-0 flex-col gap-4 p-4 md:p-5"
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
          {/* Только то, что было: прочерки ничего не говорят. */}
          <dl className="flex flex-wrap gap-x-10 gap-y-3 empty:hidden">
            {data.sleep?.minutes != null && (
              <Fact name={t("Сон")}>{formatDuration(data.sleep.minutes)}</Fact>
            )}
            {focus > 0 && <Fact name={t("Фокус")}>{formatDuration(focus)}</Fact>}
            {played > 0 && <Fact name={t("Игры")}>{formatDuration(played)}</Fact>}
          </dl>
          {done.length > 0 && (
            <div>
              <ul className="flex flex-col">{done.slice(0, FIRST).map(row)}</ul>
              {done.length > FIRST && (
                <>
                  <Unfold show={open}>
                    <ul className="flex flex-col">{done.slice(FIRST).map(row)}</ul>
                  </Unfold>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className="min-h-9 text-sm font-semibold text-muted transition-colors hover:text-foreground pointer-coarse:min-h-11"
                  >
                    {open ? t("Свернуть") : t("и ещё {0}", done.length - FIRST)}
                  </button>
                </>
              )}
            </div>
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
