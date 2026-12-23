/** Свайпы пальцем: пороги одни на всё приложение. */

/** Меньшее движение — ещё нажатие. */
export const SLOP_PX = 8;
/** Дальше этого отпущенная строка выполняет действие. */
export const COMMIT_PX = 72;
/** Доля ширины строки, после которой включается второе, дальнее действие. */
const FAR_SHARE = 0.55;

/** Куда пошёл палец. null — ещё не ясно. Прокрутке отдаём всё, что не явно вбок. */
export function swipeAxis(dx: number, dy: number): "x" | "y" | null {
  if (Math.hypot(dx, dy) < SLOP_PX) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
}

/** Номер действия, которое сработает, если отпустить сейчас. -1 — никакое. */
export function swipeStage(distance: number, width: number, actions: number): number {
  if (actions === 0 || distance < COMMIT_PX) return -1;
  return actions > 1 && distance >= Math.max(width * FAR_SHARE, COMMIT_PX * 2) ? 1 : 0;
}

/** Где стоит строка под пальцем. В сторону без действия она почти не идёт. */
export const swipeOffset = (dx: number, allowed: boolean) => (allowed ? dx : dx / 8);

/** Закрыть ли лист: утащили на треть или смахнули быстро (px за мс). */
export const closesSheet = (distance: number, height: number, speed: number) =>
  distance > 24 && (distance > height / 3 || speed > 0.5);
