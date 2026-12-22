import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import type { SleepSettings } from "./sleep";
import { zonedClock } from "./time";

/** Отметить сон можно на час раньше и на час позже выбранного времени. */
export const MARK_MARGIN = 60;
/** Столько обычно уходит на то, чтобы уснуть. */
const FALL_ASLEEP = 15;
const DAY = 1440;

export interface SleepTimes {
  bed: string;
  wake: string;
}

export interface SleepSchedule {
  weekday: SleepTimes;
  weekend: SleepTimes;
  goalMinutes: number;
}

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export function shiftTime(time: string, minutes: number): string {
  const total = (((toMinutes(time) + minutes) % DAY) + DAY) % DAY;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Сколько минут проходит от одного времени суток до другого, в том числе через полночь. */
export const minutesBetween = (from: string, to: string) =>
  (toMinutes(to) - toMinutes(from) + DAY) % DAY;

const middle = (start: string, end: string) =>
  shiftTime(start, Math.round(minutesBetween(start, end) / 2));

/** В базе лежат окна отметок, человеку показываем их середину: время отбоя и подъёма. */
export function readSchedule(
  settings: SleepSettings & { min_sleep_minutes: number },
): SleepSchedule {
  return {
    weekday: {
      bed: middle(settings.weekday_bed_start, settings.weekday_bed_end),
      wake: middle(settings.weekday_wake_start, settings.weekday_wake_end),
    },
    weekend: {
      bed: middle(settings.weekend_bed_start, settings.weekend_bed_end),
      wake: middle(settings.weekend_wake_start, settings.weekend_wake_end),
    },
    goalMinutes: settings.min_sleep_minutes,
  };
}

export function scheduleSettings({
  weekday,
  weekend,
  goalMinutes,
}: SleepSchedule): SleepSettings & { min_sleep_minutes: number } {
  const start = (time: string) => shiftTime(time, -MARK_MARGIN);
  const end = (time: string) => shiftTime(time, MARK_MARGIN);
  return {
    weekday_bed_start: start(weekday.bed),
    weekday_bed_end: end(weekday.bed),
    weekday_wake_start: start(weekday.wake),
    weekday_wake_end: end(weekday.wake),
    weekend_bed_start: start(weekend.bed),
    weekend_bed_end: end(weekend.bed),
    weekend_wake_start: start(weekend.wake),
    weekend_wake_end: end(weekend.wake),
    min_sleep_minutes: goalMinutes,
  };
}

export function parseSchedule(body: Record<string, unknown>): SleepSchedule {
  const times = (value: unknown): SleepTimes => {
    const { bed, wake } = (value ?? {}) as Record<string, unknown>;
    for (const time of [bed, wake]) {
      if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        throw new RuleError(t("Укажи время отбоя и подъёма"), 422);
      }
    }
    return { bed, wake } as SleepTimes;
  };
  const { goalMinutes } = body;
  if (
    !Number.isInteger(goalMinutes) ||
    (goalMinutes as number) < 360 ||
    (goalMinutes as number) > 660
  ) {
    throw new RuleError(t("Цель сна — от 6 до 11 часов"), 422);
  }
  return {
    weekday: times(body.weekday),
    weekend: times(body.weekend),
    goalMinutes: goalMinutes as number,
  };
}

/** Нормы сна по возрасту: AASM для подростков, National Sleep Foundation для взрослых. */
export const AGES = {
  teen: { label: "14–17", range: [480, 600] },
  adult: { label: "18–64", range: [420, 540] },
  senior: { label: "65+", range: [420, 480] },
} as const;
export type Age = keyof typeof AGES;

export const MORNINGS = {
  fresh: {
    get label() {
      return t("Бодро");
    },
    extra: 0,
  },
  okay: {
    get label() {
      return t("Так себе");
    },
    extra: 15,
  },
  tired: {
    get label() {
      return t("Разбито");
    },
    extra: 30,
  },
} as const;
export type Morning = keyof typeof MORNINGS;

/** Сколько минут в будни не хватает графику до цели вместе со временем на засыпание. */
export const scheduleGap = ({ weekday, goalMinutes }: SleepSchedule) =>
  Math.max(0, goalMinutes + FALL_ASLEEP - minutesBetween(weekday.bed, weekday.wake));

export interface Night {
  day: string;
  /** Время на часах. null: отметки нет. */
  bed: string | null;
  wake: string | null;
  minutes: number | null;
  /** Засчитана: отбой и подъём отмечены вовремя. */
  ok?: boolean;
  /** Записана вручную. */
  manual?: boolean;
}

/** latency — за сколько минут засыпает: лежать ещё не спать, поэтому в сон это время не идёт. */
export function toNight(
  log: {
    day_date: string;
    bedtime_at: string | null;
    wake_at: string | null;
    duration_minutes: number | null;
    status?: string;
    source?: string;
  },
  timeZone: string,
  latency: number,
): Night {
  const clock = (iso: string | null) => iso && zonedClock(new Date(iso), timeZone).slice(0, 5);
  return {
    day: log.day_date,
    bed: clock(log.bedtime_at),
    wake: clock(log.wake_at),
    minutes: log.duration_minutes === null ? null : Math.max(0, log.duration_minutes - latency),
    ok: log.status === "ok",
    manual: log.source === "manual",
  };
}

/** Время считается от полудня: так вечер и утро одной ночи идут подряд. */
export const NOON = "12:00";

export interface WeekSleep {
  /** Сколько спал в среднем. */
  minutes: number;
  bed: string;
  wake: string;
}

/** Обычная ночь по записанным ночам: сколько сна, когда лёг и когда встал. */
export function averageNight(nights: Night[]): WeekSleep | null {
  const full = nights.filter((night) => night.bed && night.wake && night.minutes !== null);
  if (full.length === 0) return null;
  const mean = (values: number[]) =>
    Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  const bed = mean(full.map((night) => minutesBetween(NOON, night.bed!)));
  const wake = mean(
    full.map((night) => minutesBetween(NOON, night.bed!) + minutesBetween(night.bed!, night.wake!)),
  );
  return {
    minutes: mean(full.map((night) => night.minutes!)),
    bed: shiftTime(NOON, bed),
    wake: shiftTime(NOON, wake),
  };
}
