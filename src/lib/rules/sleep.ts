import { addDays, isWeekend, zonedInstant } from "./time";

export type SleepKind = "bed" | "wake";
export type SleepStatus = "pending" | "ok" | "failed";

export interface SleepSettings {
  weekday_bed_start: string;
  weekday_bed_end: string;
  weekday_wake_start: string;
  weekday_wake_end: string;
  weekend_bed_start: string;
  weekend_bed_end: string;
  weekend_wake_start: string;
  weekend_wake_end: string;
}

export interface SleepLog {
  day_date: string;
  bedtime_at: string | null;
  wake_at: string | null;
}

export interface SleepWindow {
  kind: SleepKind;
  /** День, на который влияет сон: дата утра, а не вечера. */
  dayDate: string;
  opensAt: Date;
  closesAt: Date;
}

/**
 * Окно отбоя или подъёма для сна, который заканчивается утром dayDate.
 * Выходные окна выбираются по утру: ночь на субботу уже выходная, ночь на понедельник нет.
 */
export function sleepWindow(
  kind: SleepKind,
  dayDate: string,
  settings: SleepSettings,
  timeZone: string,
): SleepWindow {
  const prefix = isWeekend(dayDate) ? "weekend" : "weekday";
  const start = settings[`${prefix}_${kind}_start`];
  const end = settings[`${prefix}_${kind}_end`];
  // Отбой до полудня по часам — это уже ночь самого dayDate, иначе вечер накануне.
  const startDate = kind === "bed" && start >= "12:00" ? addDays(dayDate, -1) : dayDate;
  const endDate = end <= start ? addDays(startDate, 1) : startDate;
  return {
    kind,
    dayDate,
    opensAt: zonedInstant(startDate, start, timeZone),
    closesAt: zonedInstant(endDate, end, timeZone),
  };
}

export function isOpen(window: SleepWindow, now: Date): boolean {
  return window.opensAt <= now && now < window.closesAt;
}

export function sleepStatus(
  dayDate: string,
  log: SleepLog | undefined,
  settings: SleepSettings,
  timeZone: string,
  now: Date,
): SleepStatus {
  if (log?.bedtime_at && log.wake_at) return "ok";
  const missed = (kind: SleepKind) => now >= sleepWindow(kind, dayDate, settings, timeZone).closesAt;
  if (!log?.bedtime_at && missed("bed")) return "failed";
  if (!log?.wake_at && missed("wake")) return "failed";
  return "pending";
}

/**
 * Окна, в которые сегодня можно сделать отметку: отбой относится к следующему
 * утру, подъём к текущему дню. Без kind подходит любое.
 */
export function markWindows(
  kind: SleepKind | null,
  dayDate: string,
  settings: SleepSettings,
  timeZone: string,
): SleepWindow[] {
  return [
    sleepWindow("bed", addDays(dayDate, 1), settings, timeZone),
    sleepWindow("wake", dayDate, settings, timeZone),
  ].filter((item) => kind === null || item.kind === kind);
}

/** Ближайшая отметка, которую ещё можно сделать: она и показывается на кнопке. */
export function nextSleepWindow(
  dayDate: string,
  logs: SleepLog[],
  settings: SleepSettings,
  timeZone: string,
  now: Date,
): SleepWindow {
  const tomorrow = addDays(dayDate, 1);
  const isDone = ({ kind, dayDate }: SleepWindow) => {
    const log = logs.find((item) => item.day_date === dayDate);
    return Boolean(kind === "bed" ? log?.bedtime_at : log?.wake_at);
  };
  const wakeTomorrow = sleepWindow("wake", tomorrow, settings, timeZone);
  const candidates = [
    sleepWindow("wake", dayDate, settings, timeZone),
    sleepWindow("bed", tomorrow, settings, timeZone),
  ];
  return candidates.find((item) => now < item.closesAt && !isDone(item)) ?? wakeTomorrow;
}

export function durationMinutes(bedtime: Date, wake: Date): number {
  return Math.round((wake.getTime() - bedtime.getTime()) / 60_000);
}
