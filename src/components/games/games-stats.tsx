"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { GameIcon } from "@/components/game-icon";
import { Icon, ICONS } from "@/components/icon";
import { Overview } from "@/components/overview";
import { useRemote } from "@/components/people/remote";
import { formatDuration, formatShortDay, formatTime } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { EntryDialog } from "@/components/focus/entry-dialog";
import { ANY_GAME, gameTitle } from "@/lib/games";
import { RECORD_DAYS } from "@/lib/rules/focus-record";
import { GameField } from "./game-field";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { weekStart } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import { useState } from "react";
import { ShowMore } from "@/components/show-more";
import type { GameEntry, GamesHistory, GamesPage } from "@/lib/today/types";

const NEW_MINUTES = 60;

/** Успешные дни и во что играл. */
export function GamesStats() {
  const { dayDate, points, mode, timeZone, recentGames, closesAt } = useToday().state;
  const now = useServerNow();
  const [entry, setEntry] = useState<{ record?: GameEntry } | null>(null);
  const { data, reload } = useRemote<GamesHistory>(`/api/games/history?day=${dayDate}`);
  const good = points.total >= DAY_GOAL_POINTS;
  // Сегодняшний день ещё не закрыт, но цель уже видна. В болезнь стрик стоит.
  const today = good ? 1 : 0;
  // Старшие порции. Свежий ответ сервера начинает листание заново.
  const [older, setOlder] = useState<{ from: GamesHistory; pages: GamesPage[] } | null>(null);
  const pages = data && older?.from === data ? older.pages : [];
  const sessions = [...(data?.sessions ?? []), ...pages.flatMap((page) => page.sessions)];
  const more = (pages.at(-1) ?? data)?.more ?? false;
  const played = data?.playedToday ?? 0;
  const days = Map.groupBy(sessions, ({ day }) => day);

  async function loadMore() {
    const last = sessions.at(-1);
    if (!data || !last) return;
    const response = await fetch(`/api/games/history?before=${encodeURIComponent(last.startedAt)}`);
    if (!response.ok) throw new Error(String(response.status));
    setOlder({ from: data, pages: [...pages, (await response.json()) as GamesPage] });
  }

  const record = entry?.record;
  const time = (at: number) => formatTime(new Date(at).toISOString(), timeZone);
  // В первый час после смены дня предлагаем только то, что уместилось в новый день.
  const sinceClose = Math.floor((now - Date.parse(closesAt)) / 60_000) + 24 * 60;
  const fresh = Math.max(1, Math.min(NEW_MINUTES, sinceClose));
  // Время таймера измерено, правится только записанное вручную за последнюю неделю.
  const editable = ({ manual, day }: GameEntry) => manual && day >= addDays(dayDate, -RECORD_DAYS);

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
          [t("Успешных дней"), data ? data.goodDays + today : "…"],
          [t("Подряд"), data ? data.streak + (mode === "sick" ? 0 : today) : "…"],
          [t("Сыграно сегодня"), data ? formatDuration(played) : "…"],
          [t("Сыграно всего"), data ? formatDuration(data.minutes) : "…"],
        ]}
      />
      <section aria-label={t("Успешные дни")} className="flex flex-col gap-3">
        <div>
          <h2 className="section-title">{t("Две недели")}</h2>
          <p className="text-sm text-muted">
            {t("День успешный, если набрал {0} очков", DAY_GOAL_POINTS)}
          </p>
        </div>
        <div className="grid grid-cols-7 justify-items-center gap-y-2">
          {[t("Пн"), t("Вт"), t("Ср"), t("Чт"), t("Пт"), t("Сб"), t("Вс")].map((name) => (
            <span key={name} aria-hidden className="text-xs text-muted">
              {name}
            </span>
          ))}
          {cells.map((cell) => {
            const text = `${formatShortDay(cell.day, dayDate)}: ${
              cell.good
                ? t("успешный")
                : cell.rest
                  ? t("отдых")
                  : cell.day > dayDate
                    ? t("впереди")
                    : cell.day === dayDate
                      ? t("идёт")
                      : t("без цели")
            }`;
            return (
              <Link
                key={cell.day}
                href={`/progress?day=${cell.day}`}
                aria-label={text}
                title={text}
                aria-disabled={cell.day > dayDate || undefined}
                tabIndex={cell.day > dayDate ? -1 : undefined}
                className={`grid size-9 place-items-center rounded-control text-sm tabular-nums transition hover:brightness-125 active:scale-95 aria-disabled:pointer-events-none ${
                  cell.good
                    ? "bg-success text-background"
                    : cell.day > dayDate
                      ? "text-muted/50"
                      : "bg-foreground/6 text-muted"
                } ${cell.day === dayDate ? "ring-2 ring-primary" : ""}`}
              >
                {cell.good ? (
                  <Icon path={ICONS.check} className="size-4 [stroke-width:2.4]" />
                ) : cell.rest ? (
                  "–"
                ) : (
                  Number(cell.day.slice(8))
                )}
              </Link>
            );
          })}
        </div>
      </section>
      {data && (
        <section aria-label={t("Во что играл")} className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title">{t("История")}</h2>
            <button
              type="button"
              aria-label={t("Добавить игру")}
              title={t("Добавить игру")}
              onClick={() => setEntry({})}
              className="icon-btn -mr-2"
            >
              <Icon path={ICONS.plus} className="size-4.5" />
            </button>
          </div>
          {sessions.length === 0 && (
            <p className="text-sm text-muted">{t("Появится после первой игры")}</p>
          )}
          {[...days].map(([day, items]) => (
            <section key={day} aria-label={formatShortDay(day, dayDate)}>
              <h3 className="group-title pb-1 first-letter:uppercase">
                {formatShortDay(day, dayDate)}
              </h3>
              <ul>
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={!editable(item)}
                      onClick={() => setEntry({ record: item })}
                      className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-control px-2 py-2 text-left transition-colors enabled:hover:bg-foreground/5"
                    >
                      <GameIcon name={item.name} className="size-9 text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{gameTitle(item.name)}</span>
                        <span className="block text-xs text-muted tabular-nums">
                          {t("в {0}", formatTime(item.startedAt, timeZone))}
                          {item.manual && t(", вручную")}
                        </span>
                      </span>
                      <span className="text-sm text-muted tabular-nums">
                        {formatDuration(item.minutes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {more && <ShowMore onMore={loadMore} />}
        </section>
      )}
      {entry && (
        <EntryDialog
          title={record ? t("Запись") : t("Новая запись")}
          path="/api/games/records"
          entry={{ title: "", minutes: record?.minutes ?? fresh }}
          field={<GameField game={record?.name ?? recentGames[0] ?? ANY_GAME} />}
          id={record?.id}
          start={time(record ? Date.parse(record.startedAt) : now - fresh * 60_000)}
          hint={
            !record || record.day === dayDate
              ? t("Сыгранное сегодня уменьшит доступное время")
              : undefined
          }
          days={
            record
              ? undefined
              : Array.from({ length: RECORD_DAYS + 1 }, (_, index) => addDays(dayDate, -index)).map(
                  (day) => ({ day, label: formatShortDay(day, dayDate) }),
                )
          }
          onSaved={reload}
          onClose={() => setEntry(null)}
        />
      )}
    </>
  );
}
