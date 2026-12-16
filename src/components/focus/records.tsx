"use client";

import { useState } from "react";
import { formatDuration, formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import type { FocusRecord } from "@/lib/today/types";
import { EntryDialog } from "./entry-dialog";

const DEFAULT_MINUTES = 25;

/** Что и когда сделано сегодня. Чем дольше фокус, тем длиннее полоска. */
export function Records() {
  const { state, now } = useToday();
  const { records } = state.focus;
  const [editing, setEditing] = useState<{ record?: FocusRecord; start: string } | null>(null);
  const longest = Math.max(1, ...records.map(({ minutes }) => minutes));
  const time = (iso: string) => formatTime(iso, state.timeZone);
  const record = editing?.record;

  return (
    <section aria-label="Записи за день" className="card flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Записи за день</h2>
        <button
          type="button"
          aria-label="Добавить запись"
          onClick={() =>
            setEditing({ start: time(new Date(now() - DEFAULT_MINUTES * 60_000).toISOString()) })
          }
          className="btn size-9 p-0 text-lg"
        >
          +
        </button>
      </div>
      {records.length === 0 && <p className="text-sm text-muted">Пока пусто</p>}
      <ul className="flex flex-col gap-1.5">
        {records.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setEditing({ record: item, start: time(item.startedAt) })}
              className="relative flex w-full items-center gap-3 overflow-hidden rounded-control bg-white/4 px-3 py-2.5 text-left transition-colors hover:bg-white/8"
            >
              <span
                aria-hidden
                style={{ width: `${(item.minutes / longest) * 100}%` }}
                className={`absolute inset-y-0 left-0 ${item.manual ? "bg-white/8" : "bg-success/15"}`}
              />
              <span className="relative font-mono text-xs text-muted tabular-nums">
                {time(item.startedAt)}
              </span>
              <span className="relative min-w-0 flex-1 truncate">{item.title ?? "Без задачи"}</span>
              {item.manual && <span className="relative text-xs text-muted">вручную</span>}
              <span className="relative font-mono text-sm font-bold tabular-nums">
                {formatDuration(item.minutes)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <EntryDialog
          title={record ? "Запись" : "Новая запись"}
          path="/api/focus/records"
          entry={{ title: record?.title ?? "", minutes: record?.minutes ?? DEFAULT_MINUTES }}
          id={record?.id}
          // Когда шёл таймер, известно точно, это время не правится.
          start={record && !record.manual ? undefined : editing.start}
          hint={
            record && !record.manual
              ? "Время таймера можно только уменьшить"
              : "Останется в истории, но очков не даст"
          }
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
