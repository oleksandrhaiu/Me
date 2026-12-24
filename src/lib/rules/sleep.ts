import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { addDays, isWeekend, zonedInstant } from "./time";

/** К этому времени кончается любое окно отбоя. Со сменой дня в полночь ночь не связана. */
export const NIGHT_END = "04:00";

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
  /** Первая отметка, если отбой потом перенесли на позже. По ней ночь и засчитывается. */
  bed_marked_at?: string | null;
  /** failed — отметку сделали с опозданием: время записано, но ночь не засчитана. */
  status?: string;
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
  if (log?.status === "failed") return "failed";
  if (log?.bedtime_at && log.wake_at) return "ok";
  const missed = (kind: SleepKind) =>
    now >= sleepWindow(kind, dayDate, settings, timeZone).closesAt;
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

/** Проспать и отметить подъём можно, но не вечером того же дня: забытая отметка не сон. */
const LATE_WAKE_HOURS = 6;

export interface SleepMark {
  /** День, которым кончается ночь. */
  dayDate: string;
  /** open — вовремя, late — с опозданием, done — уже отмечено, closed — ещё рано. */
  state: "open" | "late" | "done" | "closed";
  at: string | null;
  opensAt: Date;
  closesAt: Date;
}

/**
 * Что сейчас с отметкой отбоя или подъёма. После окна отметить ещё можно: время сна
 * сохранится, но ночь всё равно не засчитается.
 */
export function sleepMark(
  kind: SleepKind,
  dayDate: string,
  logs: SleepLog[],
  settings: SleepSettings,
  timeZone: string,
  now: Date,
): SleepMark {
  const tomorrow = addDays(dayDate, 1);
  const logOf = (day: string) => logs.find((item) => item.day_date === day);
  const last = logOf(dayDate);
  const morning = sleepWindow("wake", dayDate, settings, timeZone);
  const lateUntil = new Date(morning.closesAt.getTime() + LATE_WAKE_HOURS * 3_600_000);
  // Утро ещё не прошло — кнопки про ночь, которая кончается сегодня, дальше про следующую.
  const current =
    kind === "bed"
      ? now < morning.closesAt && !last?.wake_at
      : last?.wake_at
        ? !logOf(tomorrow)?.bedtime_at
        : now < (last?.bedtime_at ? lateUntil : morning.closesAt);
  const night = current ? dayDate : tomorrow;
  const { opensAt, closesAt } = sleepWindow(kind, night, settings, timeZone);
  const at = (kind === "bed" ? logOf(night)?.bedtime_at : logOf(night)?.wake_at) ?? null;
  const state = at ? "done" : now < opensAt ? "closed" : now < closesAt ? "open" : "late";
  return { dayDate: night, state, at, opensAt, closesAt };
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
    return Boolean(log?.wake_at || (kind === "bed" && log?.bedtime_at));
  };
  const wakeTomorrow = sleepWindow("wake", tomorrow, settings, timeZone);
  const candidates = [
    // После полуночи отбой этой ночи отметить ещё можно.
    sleepWindow("bed", dayDate, settings, timeZone),
    sleepWindow("wake", dayDate, settings, timeZone),
    sleepWindow("bed", tomorrow, settings, timeZone),
  ];
  return candidates.find((item) => now < item.closesAt && !isDone(item)) ?? wakeTomorrow;
}

/** Меньше спать не советуем и раньше не будим, даже если по графику уже подъём. */
export const MIN_SLEEP = 300;

/** Отбой отмечен недавно, человек только уснул: звать его отмечать подъём рано. */
export const isResting = (
  { sleep }: { sleep: { bedtimeAt: string | null; wakeAt: string | null } },
  now: number,
): boolean =>
  sleep.bedtimeAt !== null &&
  sleep.wakeAt === null &&
  now - Date.parse(sleep.bedtimeAt) < MIN_SLEEP * 60_000;

export function durationMinutes(bedtime: Date, wake: Date): number {
  return Math.round((wake.getTime() - bedtime.getTime()) / 60_000);
}

/** Ночь длиннее этого — опечатка во времени. */
const MAX_NIGHT_MINUTES = 16 * 60;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Пропущенная ночь по времени на часах. Дату вечера подбираем сами: отбой позже подъёма — это
 * накануне. Записать можно только ночь, которая уже кончилась.
 */
export function nightTimes(
  dayDate: string,
  bed: unknown,
  wake: unknown,
  timeZone: string,
  now: Date,
): { bedtime: Date; wake: Date; duration: number } {
  if (
    typeof bed !== "string" ||
    typeof wake !== "string" ||
    !CLOCK.test(bed) ||
    !CLOCK.test(wake)
  ) {
    throw new RuleError(t("Укажи время отбоя и подъёма"), 422);
  }
  const bedtime = zonedInstant(bed < wake ? dayDate : addDays(dayDate, -1), bed, timeZone);
  const wakeAt = zonedInstant(dayDate, wake, timeZone);
  if (wakeAt > now) throw new RuleError(t("Это время ещё не прошло"), 422);
  const duration = durationMinutes(bedtime, wakeAt);
  if (duration <= 0 || duration > MAX_NIGHT_MINUTES) {
    throw new RuleError(t("Проверь время: ночь длиннее 16 часов"), 422);
  }
  return { bedtime, wake: wakeAt, duration };
}

/**
 * Встал раньше, чем отметился: подъём переносится на указанное время, и ночь пересчитывается
 * по нему. Честное слово человека, но в рамках: только раньше отметки, позже отбоя и тем же
 * утром. null — так поставить нельзя.
 */
export function earlierWake(
  log: SleepLog,
  time: string,
  settings: SleepSettings,
  timeZone: string,
): { wakeAt: Date; onTime: boolean; status: "ok" | "failed"; duration: number | null } | null {
  if (!log.wake_at || !CLOCK.test(time)) return null;
  const wakeAt = zonedInstant(log.day_date, time, timeZone);
  const marked = new Date(log.wake_at);
  const bedtime = log.bedtime_at ? new Date(log.bedtime_at) : null;
  if (wakeAt >= marked || (bedtime && wakeAt <= bedtime)) return null;
  const onTime = isOpen(sleepWindow("wake", log.day_date, settings, timeZone), wakeAt);
  const lay = log.bed_marked_at ? new Date(log.bed_marked_at) : bedtime;
  const bedOnTime =
    lay !== null && isOpen(sleepWindow("bed", log.day_date, settings, timeZone), lay);
  return {
    wakeAt,
    onTime,
    status: onTime && bedOnTime ? "ok" : "failed",
    duration: bedtime ? durationMinutes(bedtime, wakeAt) : null,
  };
}

/**
 * Отметил отбой, а уснуть не вышло: отбой переносится на указанное время. Только позже первой
 * отметки, раньше подъёма и не в будущее. Засчитана ли ночь, это не меняет: лёг человек вовремя.
 */
export function laterBed(
  log: SleepLog,
  time: string,
  timeZone: string,
  now: Date,
): { bedtime: Date; markedAt: string; duration: number | null } | null {
  if (!log.bedtime_at || !CLOCK.test(time)) return null;
  const markedAt = log.bed_marked_at ?? log.bedtime_at;
  const marked = new Date(markedAt);
  const wake = log.wake_at ? new Date(log.wake_at) : null;
  const bedtime = [addDays(log.day_date, -1), log.day_date]
    .map((day) => zonedInstant(day, time, timeZone))
    .find((at) => at > marked);
  if (!bedtime || bedtime > now || (wake && bedtime >= wake)) return null;
  return { bedtime, markedAt, duration: wake && durationMinutes(bedtime, wake) };
}
