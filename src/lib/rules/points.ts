/** none — мелочь без очков, light — вполсилы, например дело с ИИ. */
export const DIFFICULTIES = ["none", "light", "easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
/** Как было на деле: тут мелочь и вполсилы не нужны. */
export const FELT = ["easy", "medium", "hard"] as const satisfies readonly Difficulty[];

/**
 * Основа — измеренное сервером время: одинаковые усилия дают одинаковый результат. Числа общие
 * для всех пользователей и не настраиваются. Свой только курс: сколько минут игры даёт очко.
 */
export const REWARD: Record<Difficulty, { rate: number; bonus: number; minFocus: number }> = {
  // minFocus — сколько минут таймера нужно, чтобы бонус за завершение не попал под предел.
  none: { rate: 0, bonus: 0, minFocus: 0 },
  light: { rate: 0.25, bonus: 2, minFocus: 2 },
  easy: { rate: 0.5, bonus: 5, minFocus: 5 },
  medium: { rate: 0.75, bonus: 10, minFocus: 15 },
  hard: { rate: 1, bonus: 20, minFocus: 30 },
};
/** Курсы на выбор. Больше трёх минут за очко нельзя: цель дня тогда открывала бы весь лимит. */
export const PLAY_RATES = [1, 2, 3] as const;

/** Фокус без задачи оценивается как лёгкий. */
const FREE_RATE = REWARD.easy.rate;

/**
 * Цель дня: столько очков открывают игры и продлевают стрик. Больше, чем дают одни
 * привычки, поэтому без дел или фокуса её не набрать.
 */
export const DAY_GOAL_POINTS = 30;
export const MAX_HARD_TASKS = 2;
export const HABIT_POINTS = 5;
export const MAX_HABIT_POINTS = 15;

/** Без таймера усилия не проверить, поэтому за простые галочки в день больше не дают. */
export const MAX_UNTIMED_POINTS = 30;

export interface Points {
  total: number;
  focus: number;
  tasks: number;
  habits: number;
  focusMinutes: number;
  /** Предел за дела без таймера достигнут. */
  untimedCapped: boolean;
}

export function isDifficulty(value: unknown): value is Difficulty {
  return DIFFICULTIES.includes(value as Difficulty);
}

export function isFelt(value: unknown): value is (typeof FELT)[number] {
  return FELT.includes(value as (typeof FELT)[number]);
}

export function countPoints(
  tasks: { id: string; difficulty: Difficulty; done: boolean }[],
  /** difficulty — сложность дела, над которым работали. null — фокус без дела. */
  sessions: { taskId: string | null; difficulty: Difficulty | null; seconds: number }[],
  habitsDone: number,
): Points {
  const seconds = sessions.reduce((sum, item) => sum + item.seconds, 0);
  const focus = Math.floor(
    sessions.reduce(
      (sum, item) =>
        sum + item.seconds * (item.difficulty ? REWARD[item.difficulty].rate : FREE_RATE),
      0,
    ) / 60,
  );

  let timed = 0;
  let untimed = 0;
  for (const { id, difficulty } of tasks.filter((task) => task.done)) {
    const { bonus, minFocus } = REWARD[difficulty];
    const spent = sessions.reduce((sum, item) => sum + (item.taskId === id ? item.seconds : 0), 0);
    if (spent >= minFocus * 60) timed += bonus;
    else untimed += bonus;
  }
  const bonuses = timed + Math.min(MAX_UNTIMED_POINTS, untimed);
  const habits = Math.min(MAX_HABIT_POINTS, habitsDone * HABIT_POINTS);

  return {
    total: focus + bonuses + habits,
    focus,
    tasks: bonuses,
    habits,
    focusMinutes: Math.floor(seconds / 60),
    untimedCapped: untimed >= MAX_UNTIMED_POINTS,
  };
}
