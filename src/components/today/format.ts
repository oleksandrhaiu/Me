import { addDays } from "@/lib/rules/time";

export { formatDuration } from "@/lib/rules/duration";

const POINTS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "очко", few: "очка" };

export function formatPoints(count: number): string {
  return `${count} ${POINTS[new Intl.PluralRules("ru").select(count)] ?? "очков"}`;
}

export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("ru", { timeZone, hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
}

export function formatDay(dayDate: string): string {
  return new Intl.DateTimeFormat("ru", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${dayDate}T00:00:00Z`));
}

/** «Сегодня», «Завтра», «Пт, 18 дек.» или «Без даты». */
export function formatShortDay(day: string | null, today: string): string {
  if (day === null) return "Без даты";
  if (day === today) return "Сегодня";
  if (day === addDays(today, 1)) return "Завтра";
  return new Intl.DateTimeFormat("ru", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${day}T00:00:00Z`));
}

export function formatCountdown(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const rest = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}
