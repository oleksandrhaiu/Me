"use client";

import { Icon, ICONS } from "@/components/icon";
import { formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { weekdayNames } from "@/components/today/weekdays";
import { t } from "@/lib/i18n";
import { isHabitDay } from "@/lib/rules/habit-days";
import { addDays } from "@/lib/rules/time";
import type { TodayHabit } from "@/lib/today/types";

type Link = TodayHabit["link"];

/** Как привычка связана со сном, словами. */
export const LINKS: { key: "none" | "wake" | "sleep"; label: () => string; note: () => string }[] =
  [
    {
      key: "none",
      label: () => t("Руками"),
      note: () => t("Отмечаешь сам"),
    },
    {
      key: "wake",
      label: () => t("Подъём"),
      note: () => t("Нажал «Встаю» вовремя — отмечено"),
    },
    {
      key: "sleep",
      label: () => t("Режим сна"),
      note: () => t("Лёг и встал вовремя по графику — отмечено"),
    },
  ];

/**
 * Отбой и подъём этой ночи для привычки, связанной со сном: время отметки или срок, до которого
 * успеть. Время берётся с экрана сна, руками его не ставят.
 */
export function SleepParts({ link, className = "" }: { link: Link; className?: string }) {
  const { state } = useToday();
  if (!link) return null;
  const { sleep, sleepMarks, timeZone } = state;
  const failed = sleep.status === "failed";
  const wakeOpen = sleepMarks.wake.state !== "done" && !sleep.wakeAt;

  const parts = [
    ...(link === "sleep"
      ? [
          {
            key: "bed",
            icon: ICONS.moon,
            label: t("Отбой"),
            text: sleep.bedtimeAt ? formatTime(sleep.bedtimeAt, timeZone) : "—",
            ok: Boolean(sleep.bedtimeAt) && !failed,
          },
        ]
      : []),
    {
      key: "wake",
      icon: ICONS.sun,
      label: t("Подъём"),
      text: sleep.wakeAt
        ? formatTime(sleep.wakeAt, timeZone)
        : wakeOpen
          ? t("до {0}", formatTime(sleepMarks.wake.closesAt, timeZone))
          : "—",
      ok: Boolean(sleep.wakeAt) && !failed,
    },
  ];

  return (
    <span className={`flex items-center gap-3 text-xs tabular-nums ${className}`}>
      {parts.map(({ key, icon, label, text, ok }) => (
        <span
          key={key}
          title={label}
          className={`flex items-center gap-1 whitespace-nowrap ${ok ? "text-success" : "text-muted"}`}
        >
          <Icon path={icon} className="size-3.5" />
          <span className="sr-only">{label}</span>
          {text}
        </span>
      ))}
    </span>
  );
}

/**
 * Неделя привычки: шесть прошлых дней и сегодня. Отмеченный день — заливка, пропуск — пустая
 * клетка, выходной привычки — точка.
 */
export function WeekCells({ habit, dots = false }: { habit: TodayHabit; dots?: boolean }) {
  const { dayDate } = useToday().state;
  const days = [...habit.past, habit.done].map((done, index) => {
    const day = addDays(dayDate, index - 6);
    return { day, done, rest: !isHabitDay(habit.weekdays, day), today: index === 6 };
  });

  if (dots) {
    return (
      <span aria-hidden className="flex gap-1.5">
        {days.map(({ day, done, rest, today }) => (
          <span
            key={day}
            className={`size-1.5 rounded-full ${
              done ? "bg-success" : rest ? "bg-white/8" : today ? "bg-white/30" : "bg-white/15"
            }`}
          />
        ))}
      </span>
    );
  }

  return (
    <span aria-hidden className="flex gap-1">
      {days.map(({ day, done, rest, today }) => (
        <span
          key={day}
          className={`grid size-7 place-items-center rounded-md transition-colors duration-300 ${
            done ? "bg-success/85" : rest ? "" : "bg-white/6"
          } ${today && !done ? "ring-1 ring-white/25 ring-inset" : ""}`}
        >
          {done ? (
            <Icon path={ICONS.check} className="size-3.5 text-background [stroke-width:2.4]" />
          ) : (
            rest && <span className="size-1 rounded-full bg-white/15" />
          )}
        </span>
      ))}
    </span>
  );
}

/** Подписи над клетками недели: день недели и число, сегодня ярче. */
export function WeekHead() {
  const { dayDate } = useToday().state;
  const names = weekdayNames();
  return (
    <span aria-hidden className="flex gap-1 text-center text-[0.6875rem] leading-tight">
      {[6, 5, 4, 3, 2, 1, 0].map((back) => {
        const day = addDays(dayDate, -back);
        const weekday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
        return (
          <span key={day} className={`w-7 ${back === 0 ? "text-foreground" : "text-muted"}`}>
            {names[weekday]}
            <span className="block tabular-nums">{Number(day.slice(8))}</span>
          </span>
        );
      })}
    </span>
  );
}

/** Привычку со связью руками не отмечают: её ставит отметка сна. */
export const linkedTitle = (habit: TodayHabit) =>
  habit.rest
    ? t("Сегодня у привычки выходной")
    : habit.link && !habit.done
      ? habit.link === "sleep"
        ? t("Отметится сама, когда ляжешь и встанешь вовремя")
        : t("Отметится сама, когда нажмёшь «Встаю» вовремя")
      : undefined;

export const checkLocked = (habit: TodayHabit) => habit.rest || Boolean(habit.link && !habit.done);
