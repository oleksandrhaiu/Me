/** Забытый секундомер останавливается сам. */
export const MAX_FOCUS_MINUTES = 180;

export interface FocusTimer {
  plannedMinutes: number | null;
  /** Когда таймер запущен в последний раз. null — пауза. */
  resumedAt: string | null;
  activeSeconds: number;
}

/** Сколько секунд фокуса накоплено к моменту at. Паузы не считаются. */
export function focusSeconds(timer: FocusTimer, at: number): number {
  const running = timer.resumedAt ? Math.max(0, at - Date.parse(timer.resumedAt)) / 1000 : 0;
  const limit = (timer.plannedMinutes ?? MAX_FOCUS_MINUTES) * 60;
  return Math.min(limit, timer.activeSeconds + Math.floor(running));
}

export function isFocusOver(timer: FocusTimer, at: number): boolean {
  return focusSeconds(timer, at) >= (timer.plannedMinutes ?? MAX_FOCUS_MINUTES) * 60;
}

/** После каждого четвёртого помодоро перерыв длинный. */
export function breakMinutes(pomodoros: number): number {
  return pomodoros > 0 && pomodoros % 4 === 0 ? 15 : 5;
}
