import { DAY_GOAL_POINTS } from "./points";
import { addDays } from "./time";

export type DayColor = "green" | "yellow" | "red" | "gray";

export interface ClosedDay {
  mode: string;
  sleep_status: string;
  points: number;
}

/**
 * Цвет дня в календаре: серый — больничный или щадящий день, красный — провал сна или
 * ни одного очка, жёлтый — меньше цели, зелёный — цель дня набрана.
 * В выходной дела необязательны, поэтому решает только сон.
 */
export function dayColor({ mode, sleep_status, points }: ClosedDay): DayColor {
  if (mode === "sick" || mode === "grace") return "gray";
  if (sleep_status !== "ok") return "red";
  if (mode === "weekend") return "green";
  if (points === 0) return "red";
  return points >= DAY_GOAL_POINTS ? "green" : "yellow";
}

/** Понедельник недели, в которую входит день. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** Сколько дней подряд до сегодня есть в списке. Сегодня ещё не кончилось: пустое, оно стрик не рвёт. */
export function daysInRow(days: string[], today: string): number {
  const known = new Set(days);
  let count = 0;
  for (let day = known.has(today) ? today : addDays(today, -1); known.has(day); count += 1) {
    day = addDays(day, -1);
  }
  return count;
}

export interface Week {
  start: string;
  end: string;
  /** Минуты фокуса и игр. */
  focus: number;
  games: number;
}

/** Фокус и игры по неделям, начиная с текущей. Пустые недели тоже показываются. */
export function byWeeks(
  focus: { day: string; seconds: number }[],
  games: { day: string; minutes: number }[],
  today: string,
  weeks: number,
): Week[] {
  return Array.from({ length: weeks }, (_, index) => {
    const start = addDays(weekStart(today), -7 * index);
    const end = addDays(start, 6);
    const inWeek = ({ day }: { day: string }) => day >= start && day <= end;
    return {
      start,
      end,
      focus: Math.floor(focus.filter(inWeek).reduce((sum, { seconds }) => sum + seconds, 0) / 60),
      games: games.filter(inWeek).reduce((sum, { minutes }) => sum + minutes, 0),
    };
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
