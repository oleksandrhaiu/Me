"use client";

import { useRouter } from "next/navigation";
import { formatDuration, formatTime } from "@/components/today/format";
import { useAction, useServerNow, useToday } from "@/components/today/today-provider";

/** Главное про сон прямо сейчас: либо одна кнопка, либо время до следующей отметки. */
export function SleepNow() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const router = useRouter();
  const now = useServerNow();
  const { nextSleep, sleep, gate, timeZone } = state;
  const opens = Date.parse(nextSleep.opensAt);
  const closes = Date.parse(nextSleep.closesAt);
  // Окно отметки симметрично, посередине само время отбоя или подъёма.
  const target = (opens + closes) / 2;
  const time = (value: number | string) => formatTime(new Date(value).toISOString(), timeZone);
  const isBed = nextSleep.kind === "bed";
  const left = Math.max(0, Math.round((target - now) / 60_000));

  async function mark() {
    // История ночей приходит вместе со страницей, её копия устарела.
    if (await run("POST", `/api/sleep/${nextSleep.kind}`)) router.refresh();
  }

  return (
    <section aria-label="Сон сейчас" className="card flex flex-col gap-4 p-5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className={`grid size-12 shrink-0 place-items-center rounded-full ${isBed ? "bg-primary/15 text-primary" : "bg-amber/15 text-amber"}`}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d={
                isBed
                  ? "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"
                  : "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2m0 15v2M2.5 12h2m15 0h2M5.3 5.3l1.4 1.4m10.6 10.6 1.4 1.4m0-13.4-1.4 1.4M6.7 17.3l-1.4 1.4"
              }
            />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold">
            {nextSleep.isOpen
              ? isBed
                ? "Пора спать"
                : "Доброе утро"
              : `${isBed ? "Отбой" : "Подъём"} в ${time(target)}`}
          </p>
          <p className="text-sm text-muted">
            {nextSleep.isOpen
              ? `Отметь до ${time(nextSleep.closesAt)}`
              : `Через ${formatDuration(left)}. Отметить можно с ${time(nextSleep.opensAt)}`}
          </p>
        </div>
      </div>
      {nextSleep.isOpen && (
        <button type="button" disabled={pending} onClick={mark} className="btn btn-primary py-3 text-lg">
          {isBed ? "Ложусь спать" : "Уже встаю"}
        </button>
      )}
      {!nextSleep.isOpen && sleep.status === "failed" && state.mode !== "sick" && (
        <p className="text-sm text-glow">
          {state.grace.target === "sleep"
            ? "Прошлая ночь не считается: поблажка"
            : `Прошлая ночь не отмечена. Сегодня ${gate.capMinutes > 0 ? "игр меньше" : "без игр"}`}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
