import { addDays } from "./time";

export type DayColor = "green" | "yellow" | "red" | "gray";

export interface ClosedDay {
  mode: string;
  sleep_status: string;
  slots_total: number;
  slots_done: number;
}

/**
 * Цвет дня в календаре: серый — больничный или щадящий день, красный — провал сна
 * или ни одной закрытой задачи, жёлтый — задачи закрыты частично, зелёный — всё
 * сделано. В выходной задачи необязательны, поэтому решает только сон.
 */
export function dayColor({ mode, sleep_status, slots_total, slots_done }: ClosedDay): DayColor {
  if (mode === "sick" || mode === "grace") return "gray";
  if (sleep_status !== "ok") return "red";
  if (mode === "weekend") return "green";
  if (slots_done === 0) return "red";
  return slots_total >= 3 && slots_done === slots_total ? "green" : "yellow";
}

/** Понедельник недели, в которую входит день. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** Сыгранные минуты по неделям, начиная с текущей. Пустые недели тоже показываются. */
export function weeklyMinutes(
  banks: { day_date: string; used_minutes: number }[],
  today: string,
  weeks: number,
): { start: string; end: string; minutes: number }[] {
  return Array.from({ length: weeks }, (_, index) => {
    const start = addDays(weekStart(today), -7 * index);
    const end = addDays(start, 6);
    const minutes = banks
      .filter((bank) => bank.day_date >= start && bank.day_date <= end)
      .reduce((sum, bank) => sum + bank.used_minutes, 0);
    return { start, end, minutes };
  });
}

/** Сетка месяца: недели с понедельника, пустые клетки по краям — null. */
export function monthGrid(month: string): (string | null)[] {
  const first = `${month}-01`;
  const cells: (string | null)[] = [];
  for (let day = weekStart(first); day < first; day = addDays(day, 1)) cells.push(null);
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) cells.push(day);
  return cells;
}

export function shiftMonth(month: string, by: number): string {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}
