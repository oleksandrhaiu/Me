"use client";

import { formatDuration, formatTime } from "./format";
import { useToday } from "./today-provider";

const STATUS = {
  ok: { label: "Сон ОК", tone: "text-success" },
  failed: { label: "Сон провален", tone: "text-danger" },
  pending: { label: "Ждём подъёма", tone: "text-muted" },
};

export function SleepCard() {
  const { state, pending, send } = useToday();
  const { sleep, nextSleep, timeZone } = state;
  const excused = state.mode === "sick" || state.grace.target === "sleep";
  const { label, tone } =
    sleep.status === "failed" && excused
      ? { label: "Срыв не считается", tone: "text-glow" }
      : STATUS[sleep.status];
  const time = (iso: string | null) => (iso ? formatTime(iso, timeZone) : "—");

  return (
    <section aria-label="Сон" className="card flex flex-col gap-4 p-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">Сон</h2>
        <p className={`text-sm font-bold ${tone}`}>{label}</p>
      </div>
      {(sleep.bedtimeAt || sleep.wakeAt) && (
        <p className="text-muted">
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
      <button
        type="button"
        disabled={!nextSleep.isOpen || pending}
        onClick={() => send("POST", `/api/sleep/${nextSleep.kind}`)}
        className="rounded-control bg-primary px-4 py-4 text-lg font-bold text-background transition active:scale-[0.98] disabled:bg-white/5 disabled:text-muted"
      >
        {nextSleep.kind === "bed" ? "Я спать" : "Я проснулся"}
      </button>
      <p className="-mt-2 text-center text-sm text-muted">
        {nextSleep.isOpen
          ? `Открыто до ${time(nextSleep.closesAt)}`
          : `Откроется в ${time(nextSleep.opensAt)}`}
      </p>
    </section>
  );
}
