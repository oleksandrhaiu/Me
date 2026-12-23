/** Разбор просроченного: что сделать с задачей. */
export type Verdict = "today" | "tomorrow" | "trash" | "done";

/** Одну просроченную проще решить прямо в списке. */
export const MIN_REVIEW = 2;

const FAR_PX = 110;
const QUICK_PX = 40;
/** Быстрый смах, px за секунду. */
const QUICK_SPEED = 500;

/** Куда отпустили карточку: вправо — на сегодня, влево — на завтра, вниз — в корзину. null — вернулась. */
export function verdictOf(
  offset: { x: number; y: number },
  velocity: { x: number; y: number },
): Verdict | null {
  const goes = (way: number, speed: number) =>
    way > FAR_PX || (way > QUICK_PX && speed > QUICK_SPEED);
  if (Math.abs(offset.x) >= Math.abs(offset.y)) {
    const side = Math.sign(offset.x);
    if (!goes(Math.abs(offset.x), velocity.x * side)) return null;
    return side > 0 ? "today" : "tomorrow";
  }
  return offset.y > 0 && goes(offset.y, velocity.y) ? "trash" : null;
}
