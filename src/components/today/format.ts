import { dateLocale, plural, t } from "@/lib/i18n";
import { addDays } from "@/lib/rules/time";

export { formatDuration } from "@/lib/rules/duration";

export const formatPoints = (count: number) => plural(count, "очко|очка|очков");

export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDay(dayDate: string): string {
  return new Intl.DateTimeFormat(dateLocale(), {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${dayDate}T00:00:00Z`));
}

/** «Сегодня», «Завтра», «Пт, 18 дек.» или «Без даты». brief — без дня недели: «18 дек.». */
export function formatShortDay(day: string | null, today: string, brief = false): string {
  if (day === null) return t("Без даты");
  if (day === today) return t("Сегодня");
  if (day === addDays(today, 1)) return t("Завтра");
  if (day === addDays(today, -1)) return t("Вчера");
  return formatDate(day, brief ? undefined : "short");
}

/** Всегда числом: «18 дек.». */
export const formatDate = (day: string, weekday?: "short") =>
  new Intl.DateTimeFormat(dateLocale(), {
    timeZone: "UTC",
    weekday,
    day: "numeric",
    month: "short",
  }).format(new Date(`${day}T00:00:00Z`));

export function formatCountdown(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}

/**
 * «16–22 нояб.» или «30 нояб. – 6 дек.». Не formatRange: сервер и браузер ставят вокруг тире
 * разные пробелы, и React видит разный текст.
 */
export function formatDayRange(from: string, to: string): string {
  const short = new Intl.DateTimeFormat(dateLocale(), {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  });
  const text = (day: string) => short.format(new Date(`${day}T00:00:00Z`));
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${Number(from.slice(8))}–${text(to)}`
    : `${text(from)} – ${text(to)}`;
}
