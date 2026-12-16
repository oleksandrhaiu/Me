import { REWARD, type Difficulty } from "./points";
import { weekStart } from "./progress";
import { addDays } from "./time";

export interface WeekInput {
  focus: { day: string; seconds: number }[];
  games: { day: string; minutes: number; game: string | null; stoppedInTime: boolean | null }[];
  tasks: { day: string; difficulty: Difficulty; felt: Difficulty | null }[];
}

export interface WeekReview {
  focusMinutes: number;
  focusBefore: number;
  playedMinutes: number;
  playedBefore: number;
  games: { name: string; minutes: number }[];
  stops: { total: number; inTime: number };
  /** Сколько дел оказались легче, чем оценивались. */
  overrated: number;
}

function tally<K extends string>(items: [K, number][]): [K, number][] {
  const sums = new Map<K, number>();
  for (const [key, value] of items) sums.set(key, (sums.get(key) ?? 0) + value);
  return [...sums].sort((a, b) => b[1] - a[1]);
}

/** Итоги текущей недели и сравнение с прошлой. */
export function reviewWeek(input: WeekInput, today: string): WeekReview {
  const start = weekStart(today);
  const before = addDays(start, -7);
  const now = <T extends { day: string }>(items: T[]) => items.filter(({ day }) => day >= start);
  const past = <T extends { day: string }>(items: T[]) =>
    items.filter(({ day }) => day >= before && day < start);
  const focus = (items: WeekInput["focus"]) =>
    Math.floor(items.reduce((sum, item) => sum + item.seconds, 0) / 60);
  const played = (items: WeekInput["games"]) => items.reduce((sum, item) => sum + item.minutes, 0);

  const games = now(input.games);
  const rated = games.filter((game) => game.stoppedInTime !== null);
  return {
    focusMinutes: focus(now(input.focus)),
    focusBefore: focus(past(input.focus)),
    playedMinutes: played(games),
    playedBefore: played(past(input.games)),
    games: tally(games.map((item) => [item.game ?? "Без названия", item.minutes])).map(
      ([name, minutes]) => ({ name, minutes }),
    ),
    stops: { total: rated.length, inTime: rated.filter((game) => game.stoppedInTime).length },
    overrated: now(input.tasks).filter(
      ({ difficulty, felt }) => felt !== null && REWARD[felt].rate < REWARD[difficulty].rate,
    ).length,
  };
}

/** Одна-две подсказки по итогам недели: что заметно и что попробовать. */
export function weekAdvice(week: WeekReview): string[] {
  const advice: string[] = [];
  if (week.stops.total >= 3 && week.stops.inTime / week.stops.total < 0.6) {
    advice.push("Вовремя остановиться сложно. Бери время с запасом на один матч.");
  }
  if (week.overrated >= 3) {
    advice.push("Дела выходят легче, чем кажется. Ставь сложность на ступень ниже.");
  }
  if (week.playedBefore > 0 && week.playedMinutes > week.playedBefore * 1.25) {
    advice.push("Игр заметно больше, чем на прошлой неделе. Попробуй лимит на 15 минут меньше.");
  }
  return advice.slice(0, 2);
}
