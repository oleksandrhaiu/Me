"use client";

import { Icon, ICONS } from "@/components/icon";
import { formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { isRunning, periodLabel } from "@/components/today/weekdays";
import { t } from "@/lib/i18n";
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
 * успеть, а если лёг под утро — когда вставать. Время берётся с экрана сна, руками его не ставят.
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
        : sleep.restUntil
          ? t("в {0}", formatTime(sleep.restUntil, timeZone))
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
          className={`flex items-center gap-1 whitespace-nowrap ${ok ? "text-done" : "text-muted"}`}
        >
          <Icon path={icon} className="size-3.5" />
          <span className="sr-only">{label}</span>
          {text}
        </span>
      ))}
    </span>
  );
}

/** Привычку со связью ставит отметка сна, но её можно отметить и руками. */
export const linkedTitle = (habit: TodayHabit, today: string) =>
  habit.rest
    ? isRunning(habit, today)
      ? t("Сегодня у привычки выходной")
      : (periodLabel(habit, today) ?? undefined)
    : habit.link && !habit.done
      ? habit.link === "sleep"
        ? t("Отметится сама, когда ляжешь и встанешь вовремя")
        : t("Отметится сама, когда нажмёшь «Встаю» вовремя")
      : undefined;

export const checkLocked = (habit: TodayHabit) => habit.rest && !habit.done;
