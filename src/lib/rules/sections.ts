import type { MobileTab } from "./prefs";

/** Страницы о самом человеке: пока их не поставили в меню отдельно, они идут сразу за «Я». */
const ABOUT: MobileTab[] = ["progress", "people", "settings"];
const HREF: Record<MobileTab, string> = {
  tasks: "/",
  focus: "/focus",
  games: "/games",
  sleep: "/sleep",
  habits: "/habits",
  me: "/me",
  progress: "/progress",
  people: "/people",
  settings: "/settings",
};

/**
 * Разделы в том порядке, в каком их листают пальцем: сначала те, что в нижнем меню, за ними остальные,
 * которые лежат в «Пульте».
 */
export function sectionLine(order: MobileTab[], pinned: MobileTab[]): string[] {
  const about = ABOUT.filter((key) => !pinned.includes(key));
  const main = order.filter((key) => !about.includes(key));
  const shown = main.filter((key) => pinned.includes(key));
  const rest = main.filter((key) => !pinned.includes(key));
  return [...shown, ...rest]
    .flatMap((key) => (key === "me" ? [key, ...about] : [key]))
    .map((key) => HREF[key]);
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
