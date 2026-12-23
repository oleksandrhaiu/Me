import type { MobileTab } from "./prefs";

/** Страницы раздела «Я»: свайп идёт и по ним. */
const ME = ["/me", "/progress", "/people", "/settings"];
const HREF: Record<MobileTab, string[]> = {
  tasks: ["/"],
  focus: ["/focus"],
  games: ["/games"],
  sleep: ["/sleep"],
  habits: ["/habits"],
  me: ME,
};

/**
 * Разделы в том порядке, в каком их листают пальцем: сначала те, что в нижнем меню, за ними остальные,
 * которые лежат в «Обзоре».
 */
export function sectionLine(order: MobileTab[], pinned: MobileTab[]): string[] {
  const shown = order.filter((key) => pinned.includes(key));
  const rest = order.filter((key) => !pinned.includes(key));
  return [...shown, ...rest].flatMap((key) => HREF[key]);
}

/** Соседний раздел: step 1 — следующий, -1 — прежний. На вложенных экранах и по краям соседа нет. */
export function neighbour(line: string[], path: string, step: 1 | -1): string | null {
  const at = line.indexOf(path);
  return at < 0 ? null : (line[at + step] ?? null);
}

/** С какой стороны приходит новый экран: 1 — справа, -1 — слева, 0 — не раздел, без движения. */
export function sideOf(line: string[], from: string, to: string): number {
  const [a, b] = [line.indexOf(from), line.indexOf(to)];
  return a < 0 || b < 0 ? 0 : Math.sign(b - a);
}
