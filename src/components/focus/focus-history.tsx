"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Overview } from "@/components/overview";
import { useRemote } from "@/components/people/remote";
import { formatDuration, formatShortDay, formatTime } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { RECORD_DAYS } from "@/lib/rules/focus-record";
import { addDays } from "@/lib/rules/time";
import { joinDays, ShowMore } from "@/components/show-more";
import type { FocusHistory as History, FocusPage, FocusRecord } from "@/lib/today/types";
import { EntryDialog } from "./entry-dialog";

const NEW_MINUTES = 25;

/** Сколько сделано и чем был занят: записи по дням, последние сверху. */
export function FocusHistory() {
  const { state } = useToday();
  const { dayDate, timeZone, focus } = state;
  const now = useServerNow();
  const { data, reload } = useRemote<History>(`/api/focus/history?day=${dayDate}`);
  const [entry, setEntry] = useState<{ day: string; record?: FocusRecord } | null>(null);
  // Старшие порции. Свежая первая порция (после правки записи) начинает листание заново.
  const [older, setOlder] = useState<{ from: History; pages: FocusPage[] } | null>(null);
  const pages = data && older?.from === data ? older.pages : [];
  const past = pages.reduce((all, page) => joinDays(all, page.days), data?.days ?? []);
  const more = (pages.at(-1) ?? data)?.more ?? false;

  async function loadMore() {
    const last = past.at(-1)?.records.at(-1);
    if (!data || !last) return;
    const response = await fetch(`/api/focus/history?before=${encodeURIComponent(last.startedAt)}`);
    if (!response.ok) throw new Error(String(response.status));
    const page = (await response.json()) as FocusPage;
    setOlder({ from: data, pages: [...pages, page] });
  }

  const today = focus.records.reduce((sum, { minutes }) => sum + minutes, 0);
  const days = [
    ...(focus.records.length > 0
      ? [
          {
            day: dayDate,
            records: focus.records.toSorted((a, b) => b.startedAt.localeCompare(a.startedAt)),
          },
        ]
      : []),
    ...past,
  ];
  const time = (at: number) => formatTime(new Date(at).toISOString(), timeZone);
  const range = ({ startedAt, minutes }: FocusRecord) =>
    `${time(Date.parse(startedAt))} – ${time(Date.parse(startedAt) + minutes * 60_000)}`;
  // Время таймера в закрытом дне уже дало очки, его не меняем.
  const locked = (day: string, record: FocusRecord) =>
    day < addDays(dayDate, -RECORD_DAYS) || (day !== dayDate && !record.manual);
  const record = entry?.record;
  const measured = record && !record.manual;

  return (
    <>
      <Overview
        items={[
          [t("Помодоро сегодня"), focus.pomodoros],
          [t("Фокус сегодня"), formatDuration(today)],
          [t("Всего помодоро"), data ? data.pomodoros + focus.pomodoros : "…"],
          [t("Всего в фокусе"), data ? formatDuration(data.minutes + today) : "…"],
        ]}
      />
      <section aria-label={t("Записи")} className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{t("Записи")}</h2>
          <button
            type="button"
            aria-label={t("Добавить запись")}
            title={t("Добавить запись")}
            onClick={() => setEntry({ day: dayDate })}
            className="-mr-2 grid size-10 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
          >
            <Icon path={ICONS.plus} className="size-4.5" />
          </button>
        </div>
        {data && days.length === 0 && (
          <p className="text-sm text-muted">
            {t("Первая запись появится, когда закончится таймер")}
          </p>
        )}
        {days.map(({ day, records }) => (
          <section key={day} aria-label={formatShortDay(day, dayDate)}>
            <h3 className="pb-1 text-sm text-muted first-letter:uppercase">
              {formatShortDay(day, dayDate)}
            </h3>
            <ul className="relative -mx-2 before:absolute before:top-5 before:bottom-10 before:left-3.75 before:w-px before:bg-primary/30">
              {records.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={locked(day, item)}
                    onClick={() => setEntry({ day, record: item })}
                    className="flex w-full items-start gap-3.5 rounded-control px-2 py-2 text-left transition-colors enabled:hover:bg-white/5"
                  >
                    <span
                      aria-hidden
                      className={`relative mt-1 size-4 shrink-0 rounded-full border-[3px] border-pane ring-2 ring-inset ${
                        item.manual ? "bg-pane ring-muted/60" : "bg-primary ring-primary"
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">
                        {item.title ?? t("Без задачи")}
                      </span>
                      <span className="block text-xs text-muted tabular-nums">
                        {range(item)}
                        {item.manual && t(", вручную")}
                      </span>
                    </span>
                    <span className="mt-0.5 text-sm text-muted tabular-nums">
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
      {entry && (
        <EntryDialog
          title={record ? t("Запись") : t("Новая запись")}
          path="/api/focus/records"
          entry={{ title: record?.title ?? "", minutes: record?.minutes ?? NEW_MINUTES }}
          id={record?.id}
          day={entry.day}
          taskId={record?.taskId ?? null}
          // Когда шёл таймер, известно точно, это время не правится.
          start={
            measured
              ? undefined
              : time(record ? Date.parse(record.startedAt) : now - NEW_MINUTES * 60_000)
          }
          hint={
            measured
              ? t("Время таймера можно только уменьшить")
              : t("Останется в истории, но очков не даст")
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
