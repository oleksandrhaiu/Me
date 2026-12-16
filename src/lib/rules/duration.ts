/** 90 → «1ч30м», 30 → «30м», 120 → «2ч». */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}м`;
  return rest === 0 ? `${hours}ч` : `${hours}ч${rest}м`;
}

const PARTS = /^(?:(\d+(?:\.\d+)?)(?:ч|час|часа|часов|h))?(?:(\d+)(?:м|мин|минут|минута|минуты|m|min)?)?$/;

/**
 * Понимает «90мин», «1,5ч», «1ч30м», «1:30» и просто число. Число без единиц до пяти
 * и дробное — это часы, остальное — минуты. Возвращает null, если не разобрать.
 */
export function parseDuration(text: string): number | null {
  const value = text.toLowerCase().replaceAll(/\s|\.$/g, "").replace(",", ".");
  const clock = value.match(/^(\d{1,2}):([0-5]\d)$/);
  if (clock) return Number(clock[1]) * 60 + Number(clock[2]);
  if (/^\d+(\.\d+)?$/.test(value)) {
    const number = Number(value);
    return number <= 5 || value.includes(".") ? Math.round(number * 60) : number;
  }
  const parts = value.match(PARTS);
  if (!value || !parts) return null;
  return Math.round(Number(parts[1] ?? 0) * 60) + Number(parts[2] ?? 0);
}
