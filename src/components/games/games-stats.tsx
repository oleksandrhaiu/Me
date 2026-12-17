"use client";

import { GameIcon } from "@/components/game-icon";
import { Icon, ICONS } from "@/components/icon";
import { Overview } from "@/components/overview";
import { useRemote } from "@/components/people/remote";
import { formatDuration, formatShortDay, formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { weekStart } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import type { GamesHistory } from "@/lib/today/types";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

/** Успешные дни и во что играл. */
export function GamesStats() {
  const { dayDate, points, mode, timeZone } = useToday().state;
  const { data } = useRemote<GamesHistory>(`/api/games/history?day=${dayDate}`);
  const good = points.total >= DAY_GOAL_POINTS;
  // Сегодняшний день ещё не закрыт, но цель уже видна. В болезнь стрик стоит.
  const today = good ? 1 : 0;
  const sessions = data?.sessions ?? [];
  const played = sessions
    .filter(({ day }) => day === dayDate)
    .reduce((sum, { minutes }) => sum + minutes, 0);
  const days = Map.groupBy(sessions, ({ day }) => day);

  const past = new Map(data?.recent.map((item) => [item.day, item]));
  const first = addDays(weekStart(dayDate), -7);
  const cells = Array.from({ length: 14 }, (_, index) => {
    const day = addDays(first, index);
    const known = day === dayDate ? { good, rest: mode === "sick" } : past.get(day);
    return { day, good: known?.good ?? false, rest: known?.rest ?? false };
  });

  return (
    <>
      <Overview
        items={[
          ["Успешных дней", data ? data.goodDays + today : "…"],
          ["Подряд", data ? data.streak + (mode === "sick" ? 0 : today) : "…"],
          ["Сыграно сегодня", data ? formatDuration(played) : "…"],
          ["Сыграно всего", data ? formatDuration(data.minutes) : "…"],
        ]}
      />
      <section aria-label="Успешные дни" className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-bold">Две недели</h2>
          <p className="text-sm text-muted">День успешный, если набрал {DAY_GOAL_POINTS} очков</p>
        </div>
        <div className="grid grid-cols-7 justify-items-center gap-y-2">
          {WEEKDAYS.map((name) => (
            <span key={name} aria-hidden className="text-xs text-muted">
              {name}
            </span>
          ))}
          {cells.map((cell) => {
            const text = `${formatShortDay(cell.day, dayDate)}: ${
              cell.good
                ? "успешный"
                : cell.rest
                  ? "отдых"
                  : cell.day > dayDate
                    ? "впереди"
                    : cell.day === dayDate
                      ? "идёт"
                      : "без цели"
            }`;
            return (
              <span
                key={cell.day}
                role="img"
                aria-label={text}
                title={text}
                className={`grid size-9 place-items-center rounded-control text-sm tabular-nums ${
                  cell.good
                    ? "bg-success text-background"
                    : cell.day > dayDate
                      ? "text-muted/50"
                      : "bg-white/6 text-muted"
                } ${cell.day === dayDate ? "ring-2 ring-primary" : ""}`}
              >
                {cell.good ? (
                  <Icon path={ICONS.check} className="size-4 [stroke-width:2.4]" />
                ) : cell.rest ? (
                  "–"
                ) : (
                  Number(cell.day.slice(8))
                )}
              </span>
            );
          })}
        </div>
      </section>
      {data && (
        <section aria-label="Во что играл" className="flex flex-col gap-4">
          <h2 className="text-lg font-bold">История</h2>
          {sessions.length === 0 && (
            <p className="text-sm text-muted">Появится после первой игры</p>
          )}
          {[...days].map(([day, items]) => (
            <section key={day} aria-label={formatShortDay(day, dayDate)}>
              <h3 className="pb-1 text-sm text-muted first-letter:uppercase">
                {formatShortDay(day, dayDate)}
              </h3>
              <ul>
                {items.map(({ id, name, startedAt, minutes }) => (
                  <li key={id} className="flex items-center gap-3 py-2">
                    <GameIcon name={name} className="size-9 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{name}</span>
                      <span className="block text-xs text-muted tabular-nums">
                        в {formatTime(startedAt, timeZone)}
                      </span>
                    </span>
                    <span className="text-sm text-muted tabular-nums">
                      {formatDuration(minutes)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </section>
      )}
    </>
  );
}
