/** Время дня привычки: на него делится список. null — любое. */
export const PARTS = ["morning", "day", "evening"] as const;
export type Part = (typeof PARTS)[number];

export const isPart = (value: unknown): value is Part => PARTS.includes(value as Part);

/** Заметка к дню привычки. */
export const MAX_HABIT_NOTE = 200;

export interface PartGroup<T> {
  part: Part | null;
  habits: T[];
}

/** Утро, день, вечер и остальное. Время не выбрано ни у одной — группа одна, и заголовок ей не нужен. */
export function byPart<T extends { part?: Part | null }>(habits: T[]): PartGroup<T>[] {
  return [...PARTS, null]
    .map((part) => ({ part, habits: habits.filter((habit) => (habit.part ?? null) === part) }))
    .filter((group) => group.habits.length > 0);
}
