"use client";

import { formatDuration, formatTime } from "./format";
import { useAction, useToday } from "./today-provider";

const STATUS = {
  ok: { label: "Сон ОК", tone: "text-success" },
  failed: { label: "Сон провален", tone: "text-danger" },
  pending: { label: "Ждём подъёма", tone: "text-muted" },
};

export function SleepPanel() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const { sleep, nextSleep, timeZone } = state;
  const excused = state.mode === "sick" || state.grace.target === "sleep";
  const { label, tone } =
    sleep.status === "failed" && excused
      ? { label: "Срыв не считается", tone: "text-glow" }
      : STATUS[sleep.status];
  const time = (iso: string | null) => (iso ? formatTime(iso, timeZone) : "—");
  const action = nextSleep.kind === "bed" ? "Я спать" : "Я проснулся";

  return (
    <section aria-label="Сон" className="card flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-bold">Сон</h2>
        <p className={`text-sm font-bold transition-colors duration-300 ${tone}`}>{label}</p>
      </div>
      {(sleep.bedtimeAt || sleep.wakeAt) && (
        <p className="text-sm text-muted">
          <span className="font-mono text-foreground tabular-nums">
            {time(sleep.bedtimeAt)} → {time(sleep.wakeAt)}
          </span>
          {sleep.durationMinutes !== null && (
            <>
              {" · "}
              {formatDuration(sleep.durationMinutes)}
              {sleep.durationMinutes < sleep.goalMinutes &&
                `, цель ${formatDuration(sleep.goalMinutes)}`}
            </>
          )}
        </p>
      )}
      {nextSleep.isOpen ? (
        <>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("POST", `/api/sleep/${nextSleep.kind}`)}
            className="btn btn-primary py-3"
          >
            {pending ? "Отмечаем…" : action}
          </button>
          <p className="text-center text-xs text-muted">Открыто до {time(nextSleep.closesAt)}</p>
        </>
      ) : (
        <button type="button" disabled className="btn py-2.5 text-sm">
          {action} · откроется в {time(nextSleep.opensAt)}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
