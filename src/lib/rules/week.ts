import type { Motive } from "./play";
import { REWARD, type Difficulty } from "./points";
import { weekStart } from "./progress";
import { addDays } from "./time";

export interface WeekInput {
  focus: { day: string; seconds: number }[];
  games: { day: string; minutes: number; game: string | null; motive: string | null; stoppedInTime: boolean | null }[];
  urges: { day: string; resisted: boolean }[];
  tasks: { day: string; difficulty: Difficulty; felt: Difficulty | null }[];
}

export interface WeekReview {
  focusMinutes: number;
  focusBefore: number;
  playedMinutes: number;
  playedBefore: number;
  games: { name: string; minutes: number }[];
  motives: { motive: Motive; count: number }[];
  urges: { total: number; resisted: number };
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
  const urges = now(input.urges);
  const rated = games.filter((game) => game.stoppedInTime !== null);
  return {
    focusMinutes: focus(now(input.focus)),
    focusBefore: focus(past(input.focus)),
    playedMinutes: played(games),
    playedBefore: played(past(input.games)),
    games: tally(games.map((item) => [item.game ?? "Без названия", item.minutes])).map(
      ([name, minutes]) => ({ name, minutes }),
    ),
    motives: tally(
      games.flatMap((item): [Motive, number][] => (item.motive ? [[item.motive as Motive, 1]] : [])),
    ).map(([motive, count]) => ({ motive, count })),
    urges: { total: urges.length, resisted: urges.filter((urge) => urge.resisted).length },
    stops: { total: rated.length, inTime: rated.filter((game) => game.stoppedInTime).length },
    overrated: now(input.tasks).filter(
      ({ difficulty, felt }) => felt !== null && REWARD[felt].rate < REWARD[difficulty].rate,
    ).length,
  };
}

/** Одна-две подсказки по итогам недели: что заметно и что попробовать. */
export function weekAdvice(week: WeekReview): string[] {
  const advice: string[] = [];
  const sessions = week.motives.reduce((sum, item) => sum + item.count, 0);
  const share = (motive: Motive) =>
    sessions >= 3 ? (week.motives.find((item) => item.motive === motive)?.count ?? 0) / sessions : 0;

  if (share("escape") >= 0.3) {
    advice.push("Часто играешь, чтобы уйти от проблем. Выпиши одну из них и сделай с ней маленький шаг до игры.");
  }
  if (share("habit") + share("boredom") >= 0.5) {
    advice.push("Чаще всего играешь от скуки или по привычке. Придумай замену заранее: запиши её в план на случай тяги.");
  }
  if (week.stops.total >= 3 && week.stops.inTime / week.stops.total < 0.6) {
    advice.push("Останавливаться вовремя трудно. Бери время с запасом на один матч и не начинай новый после сигнала.");
  }
  if (week.overrated >= 3) {
    advice.push("Несколько дел оказались легче, чем казалось. Оценивай их на ступень ниже.");
  }
  if (week.playedBefore > 0 && week.playedMinutes > week.playedBefore * 1.25) {
    advice.push("Игр стало заметно больше, чем на прошлой неделе. Попробуй снизить дневной лимит на 15 минут.");
  }
  return advice.slice(0, 2);
}
