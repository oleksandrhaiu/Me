"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { formatDuration, formatTime } from "@/components/today/format";
import { useAction, useServerNow, useToday } from "@/components/today/today-provider";
import { isResting, type SleepKind } from "@/lib/rules/sleep";

/** Ближайшая отметка сна: что это, когда и что о ней сказать. */
export function useNextMark() {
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
  // Лёг под утро: окно подъёма уже открыто, но будить рано.
  const resting = nextSleep.kind === "wake" && isResting(state, now);
  const isOpen = nextSleep.isOpen && !resting;
  const left = Math.max(0, Math.round((target - now) / 60_000));

  async function mark(kind: SleepKind = nextSleep.kind) {
    // История ночей приходит вместе со страницей, её копия устарела.
    if (await run("POST", `/api/sleep/${kind}`)) router.refresh();
  }

  return {
    isBed,
    isOpen,
    resting,
    target: time(target),
    title: isOpen ? (isBed ? t("Пора спать") : t("Доброе утро")) : null,
    hint: nextSleep.isOpen
      ? t("Отметь до {0}", time(nextSleep.closesAt))
      : t("Через {0}. Отметить можно с {1}", formatDuration(left), time(nextSleep.opensAt)),
    missed:
      nextSleep.isOpen || sleep.status !== "failed" || state.mode === "sick"
        ? null
        : state.grace.target === "sleep"
          ? t("Прошлая ночь не считается: поблажка")
          : t(
              "{0}. Сегодня {1}",
              sleep.bedtimeAt && (sleep.wakeAt || isResting(state, now))
                ? t("Прошлая ночь не по графику")
                : t("Прошлая ночь не отмечена"),
              gate.capMinutes > 0 ? t("игр меньше") : t("без игр"),
            ),
    action: isBed ? t("Ложусь спать") : t("Уже встаю"),
    mark,
    pending,
    error,
  };
}

/** Напоминание об отметке среди дел. */
export function SleepNow() {
  const { isBed, isOpen, resting, target, title, hint, missed, action, mark, pending, error } =
    useNextMark();
  if (resting) return null;

  return (
    <section aria-label={t("Сон сейчас")} className="card flex flex-col gap-4 p-4">
      <div className="flex items-center gap-4">
        <span
          aria-hidden
          className={`grid size-12 shrink-0 place-items-center rounded-full ${isBed ? "bg-primary/15 text-primary" : "bg-amber/15 text-amber"}`}
        >
          <SleepIcon isBed={isBed} className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold">
            {title ?? t("{0} в {1}", isBed ? t("Отбой") : t("Подъём"), target)}
          </p>
          <p className="text-sm text-muted">{hint}</p>
        </div>
      </div>
      {isOpen && (
        <button
          type="button"
          disabled={pending}
          onClick={() => mark()}
          className="btn btn-primary py-3 text-lg"
        >
          {action}
        </button>
      )}
      {missed && <p className="text-sm text-glow">{missed}</p>}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

export function SleepIcon({ isBed, className }: { isBed: boolean; className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={className}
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
  );
}
