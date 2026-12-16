export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/**
 * Одно очко — минута игры. Основа — измеренное сервером время: одинаковые усилия дают
 * одинаковый результат, а галочка без работы не даёт ничего. Числа общие для всех
 * пользователей и не настраиваются.
 */
export const REWARD: Record<Difficulty, { rate: number; bonus: number; minFocus: number }> = {
  // minFocus — сколько минут таймера нужно, чтобы получить бонус за завершение.
  easy: { rate: 0.5, bonus: 5, minFocus: 5 },
  medium: { rate: 0.75, bonus: 10, minFocus: 15 },
  hard: { rate: 1, bonus: 20, minFocus: 30 },
};
/** Фокус без задачи оценивается как лёгкий. */
const FREE_RATE = REWARD.easy.rate;

/** Меньше этого фокуса в будни игры не открываются. */
export const MIN_FOCUS_MINUTES = 30;
export const MAX_HARD_TASKS = 2;
export const HABIT_POINTS = 5;
export const MAX_HABIT_POINTS = 15;

export interface Points {
  total: number;
  focus: number;
  tasks: number;
  habits: number;
  focusMinutes: number;
}

export function isDifficulty(value: unknown): value is Difficulty {
  return DIFFICULTIES.includes(value as Difficulty);
}

export function countPoints(
  tasks: { id: string; difficulty: Difficulty; done: boolean }[],
  sessions: { taskId: string | null; seconds: number }[],
  habitsDone: number,
): Points {
  const secondsFor = (taskId: string) =>
    sessions.reduce((sum, item) => sum + (item.taskId === taskId ? item.seconds : 0), 0);
  const allSeconds = sessions.reduce((sum, item) => sum + item.seconds, 0);

  let freeSeconds = allSeconds;
  let focus = 0;
  let bonuses = 0;
  for (const { id, difficulty, done } of tasks) {
    const { rate, bonus, minFocus } = REWARD[difficulty];
    const seconds = secondsFor(id);
    freeSeconds -= seconds;
    focus += (seconds / 60) * rate;
    if (done && seconds >= minFocus * 60) bonuses += bonus;
  }
  focus = Math.floor(focus + (freeSeconds / 60) * FREE_RATE);
  const habits = Math.min(MAX_HABIT_POINTS, habitsDone * HABIT_POINTS);

  return {
    total: focus + bonuses + habits,
    focus,
    tasks: bonuses,
    habits,
    focusMinutes: Math.floor(allSeconds / 60),
  };
}
