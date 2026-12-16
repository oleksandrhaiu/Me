import { RuleError } from "./error";

const TIME_FIELDS = [
  "weekday_bed_start",
  "weekday_bed_end",
  "weekday_wake_start",
  "weekday_wake_end",
  "weekend_bed_start",
  "weekend_bed_end",
  "weekend_wake_start",
  "weekend_wake_end",
] as const;

const NUMBER_FIELDS = [
  "min_sleep_minutes",
  "weekday_limit_minutes",
  "weekend_limit_minutes",
  "penalty_limit_minutes",
  "emergency_limit_minutes",
  "habit_bonus_minutes",
] as const;

const FLAG_FIELDS = ["penalty_enabled", "sick_day_grants_bank"] as const;

export type RuleSettings = Record<(typeof TIME_FIELDS)[number], string> &
  Record<(typeof NUMBER_FIELDS)[number], number> &
  Record<(typeof FLAG_FIELDS)[number], boolean> & { urge_plan: string };

export interface ProfileSettings {
  timezone: string;
  day_close_time: string;
}

const invalid = (message: string) => new RuleError(message, 422);

function readTime(value: unknown): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw invalid("Время нужно указать в формате ЧЧ:ММ");
  }
  return value;
}

function readMinutes(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1440) {
    throw invalid("Минуты — целое число от 0 до 1440");
  }
  return value;
}

function readPlan(value: unknown): string {
  if (typeof value !== "string" || value.length > 200) {
    throw invalid("План на случай тяги — не длиннее 200 символов");
  }
  return value.trim();
}

function readTimeZone(value: unknown): string {
  try {
    if (typeof value !== "string" || !value) throw new Error();
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value;
  } catch {
    throw invalid("Такого часового пояса нет. Пример: Europe/Kyiv");
  }
}

/** Минуты от закрытия дня: так подъём, отбой и полночь идут по порядку. */
function sinceClose(time: string, closeTime: string): number {
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  return (minutes(time) - minutes(closeTime) + 1440) % 1440;
}

function assertWindows(settings: RuleSettings, closeTime: string) {
  for (const [prefix, label] of [
    ["weekday", "В будни"],
    ["weekend", "В выходные"],
  ] as const) {
    const bedStart = settings[`${prefix}_bed_start`];
    const at = (field: "wake_start" | "wake_end" | "bed_start" | "bed_end") =>
      sinceClose(settings[`${prefix}_${field}`], closeTime);
    // Отбой может закончиться ровно в момент закрытия дня.
    const bedEnd = at("bed_end") || 1440;

    if (at("wake_start") >= at("wake_end")) {
      throw invalid(`${label} окно подъёма должно заканчиваться позже, чем начинается`);
    }
    if (at("bed_start") >= bedEnd) {
      throw invalid(`${label} отбой должен закончиться до закрытия дня (${closeTime})`);
    }
    if (at("wake_end") > at("bed_start") || (bedStart < "12:00" && bedStart >= closeTime)) {
      throw invalid(`${label} отбой должен начинаться после полудня и после окна подъёма`);
    }
  }
}

/** Проверяет настройки целиком: окна сна зависят друг от друга и от закрытия дня. */
export function parseSettings(body: Record<string, unknown>): {
  profile: ProfileSettings;
  settings: RuleSettings;
} {
  const settings = Object.fromEntries([
    ...TIME_FIELDS.map((field) => [field, readTime(body[field])]),
    ...NUMBER_FIELDS.map((field) => [field, readMinutes(body[field])]),
    ...FLAG_FIELDS.map((field) => {
      if (typeof body[field] !== "boolean") throw invalid("Неверное значение переключателя");
      return [field, body[field]];
    }),
    ["urge_plan", readPlan(body.urge_plan)],
  ]) as RuleSettings;
  const profile = {
    timezone: readTimeZone(body.timezone),
    day_close_time: readTime(body.day_close_time),
  };
  if (profile.day_close_time >= "12:00") throw invalid("День должен закрываться до полудня");
  assertWindows(settings, profile.day_close_time);
  return { profile, settings };
}
