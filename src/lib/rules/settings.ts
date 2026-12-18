import { t } from "@/lib/i18n";
import { formatDuration } from "./duration";
import { RuleError } from "./error";
import { PLAY_RATES } from "./points";
import type { SleepSettings } from "./sleep";

const NUMBER_FIELDS = [
  "weekday_limit_minutes",
  "weekend_limit_minutes",
  "penalty_limit_minutes",
  "emergency_limit_minutes",
  "habit_bonus_minutes",
] as const;

/** Выше игра перестаёт быть дополнением к делам. */
const MAX_MINUTES: Record<(typeof NUMBER_FIELDS)[number], number> = {
  weekday_limit_minutes: 240,
  weekend_limit_minutes: 360,
  penalty_limit_minutes: 120,
  emergency_limit_minutes: 120,
  habit_bonus_minutes: 60,
};

const FLAG_FIELDS = ["penalty_enabled", "sick_day_grants_bank"] as const;

/** Регистрация и новый пароль по почте. Включить, когда подключён свой SMTP. */
export const EMAIL_SIGNUP: boolean = false;
export const MIN_PASSWORD = 8;
/** Сколько действует переход из письма к смене пароля. */
export const RESET_SECONDS = 15 * 60;
export const RESET_COOKIE = "me-reset";

export type RuleSettings = Record<(typeof NUMBER_FIELDS)[number], number> &
  Record<(typeof FLAG_FIELDS)[number], boolean> & { minutes_per_point: number };

export interface ProfileSettings {
  timezone: string;
  day_close_time: string;
}

const invalid = (message: string) => new RuleError(message, 422);

function readTime(value: unknown): string {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw invalid(t("Время нужно указать в формате ЧЧ:ММ"));
  }
  return value;
}

function readMinutes(value: unknown, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw invalid(t("Минуты — целое число от 0"));
  }
  if (value > max)
    throw invalid(t("{0} — много. Здесь можно до {1}", formatDuration(value), formatDuration(max)));
  return value;
}

function readTimeZone(value: unknown): string {
  try {
    if (typeof value !== "string" || !value) throw new Error();
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value;
  } catch {
    throw invalid(t("Такого часового пояса нет. Пример: Europe/Kyiv"));
  }
}

/** Минуты от закрытия дня: так подъём, отбой и полночь идут по порядку. */
function sinceClose(time: string, closeTime: string): number {
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  return (minutes(time) - minutes(closeTime) + 1440) % 1440;
}

/** Окна сна не должны пересекаться между собой и с закрытием дня. */
export function assertWindows(settings: SleepSettings, closeTime: string) {
  for (const [prefix, label] of [
    ["weekday", t("В будни")],
    ["weekend", t("В выходные")],
  ] as const) {
    const bedStart = settings[`${prefix}_bed_start`];
    const at = (field: "wake_start" | "wake_end" | "bed_start" | "bed_end") =>
      sinceClose(settings[`${prefix}_${field}`], closeTime);
    // Отбой может закончиться ровно в момент закрытия дня.
    const bedEnd = at("bed_end") || 1440;

    if (at("wake_start") >= at("wake_end")) {
      throw invalid(
        t("{0} подъём слишком близко к закрытию дня ({1})", label, closeTime.slice(0, 5)),
      );
    }
    if (at("bed_start") >= bedEnd) {
      throw invalid(
        t(
          "{0} слишком поздний отбой: он должен быть хотя бы за час до закрытия дня ({1})",
          label,
          closeTime.slice(0, 5),
        ),
      );
    }
    if (at("wake_end") > at("bed_start") || (bedStart < "12:00" && bedStart >= closeTime)) {
      throw invalid(t("{0} отбой должен быть вечером и после подъёма", label));
    }
  }
}

/** Проверяет настройки целиком: закрытие дня не должно попасть внутрь окон сна. */
export function parseSettings(
  body: Record<string, unknown>,
  windows: SleepSettings,
): {
  profile: ProfileSettings;
  settings: RuleSettings;
} {
  const rate = body.minutes_per_point;
  if (!PLAY_RATES.some((item) => item === rate)) throw invalid(t("Такого курса нет"));
  const settings = Object.fromEntries([
    ["minutes_per_point", rate],
    ...NUMBER_FIELDS.map((field) => [field, readMinutes(body[field], MAX_MINUTES[field])]),
    ...FLAG_FIELDS.map((field) => {
      if (typeof body[field] !== "boolean") throw invalid(t("Неверное значение переключателя"));
      return [field, body[field]];
    }),
  ]) as RuleSettings;
  if (settings.penalty_limit_minutes > settings.weekday_limit_minutes) {
    throw invalid(t("Без отметки сна нельзя играть дольше, чем в обычный день"));
  }
  const profile = {
    timezone: readTimeZone(body.timezone),
    day_close_time: readTime(body.day_close_time),
  };
  if (profile.day_close_time >= "12:00") throw invalid(t("День должен закрываться до полудня"));
  assertWindows(windows, profile.day_close_time);
  return { profile, settings };
}

/** Вход начат в приложении, а Google открыт в обычном браузере. */
export const APP_LOGIN_COOKIE = "me-app-login";
export const APP_LOGIN_SECONDS = 600;
