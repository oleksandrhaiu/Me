import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { MOBILE_TABS, type MobileTab } from "./prefs";

/** Всегда, только с делами внутри или никогда. */
export const SHOWS = ["always", "filled", "never"] as const;
export type Show = (typeof SHOWS)[number];

/** Порядок, видимость и описания вкладок. Ключи: today, done, list:…, folder:…, tag:…, а group:… — целые группы, extra:… — мелочи, которые включены, пока их не выключат. */
export interface Sidebar {
  order: string[];
  show: Record<string, Show>;
  notes: Record<string, string>;
  /** Порядок разделов в главном меню. Пусто — обычный. */
  nav: MobileTab[];
}

/** review — разбор просроченного, fly — кружок очков летит в цель дня. */
export type ExtraKey = "extra:review" | "extra:fly";

export const EMPTY_SIDEBAR: Sidebar = { order: [], show: {}, notes: {}, nav: [] };
export const MAX_TAB_NOTE = 120;
const MAX_TABS = 400;
const KEY =
  /^(group:(lists|tags)|extra:(review|fly)|today|upcoming|inbox|all|done|archive|(list|folder):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|tag:.{1,30})$/i;

const isKey = (value: unknown): value is string => typeof value === "string" && KEY.test(value);

const readNav = (nav: unknown[]) =>
  [...new Set(nav)].filter((key): key is MobileTab => MOBILE_TABS.includes(key as MobileTab));

/** Чужое и лишнее отбрасывает: вкладка могла исчезнуть на другом устройстве. */
export function readSidebar(value: unknown): Sidebar {
  if (typeof value !== "object" || value === null) return EMPTY_SIDEBAR;
  const { order, show, notes, nav } = value as Record<string, unknown>;
  const entries = (source: unknown) =>
    Object.entries(typeof source === "object" && source !== null ? source : {}).filter(([key]) =>
      isKey(key),
    );
  return {
    order: Array.isArray(order) ? [...new Set(order.filter(isKey))].slice(0, MAX_TABS) : [],
    show: Object.fromEntries(
      entries(show)
        // «Сегодня» скрыть нельзя: с него приложение начинается.
        .filter(([key, item]) => key !== "today" && SHOWS.includes(item as Show))
        .slice(0, MAX_TABS),
    ),
    notes: Object.fromEntries(
      entries(notes)
        .filter(([, text]) => typeof text === "string" && text.trim())
        .map(([key, text]) => [key, (text as string).trim().slice(0, MAX_TAB_NOTE)])
        .slice(0, MAX_TABS),
    ),
    nav: Array.isArray(nav) ? readNav(nav) : [],
  };
}

export function parseSidebar(value: unknown): Sidebar {
  const { order, show, notes } = (value ?? {}) as Record<string, unknown>;
  if (!Array.isArray(order) || typeof show !== "object" || typeof notes !== "object") {
    throw new RuleError(t("Неверный запрос"), 400);
  }
  return readSidebar(value);
}

/** Сначала по сохранённому порядку, новые вкладки в конце. */
export function inOrder<T>(items: T[], keyOf: (item: T) => string, order: string[]): T[] {
  const place = (item: T) => {
    const index = order.indexOf(keyOf(item));
    return index < 0 ? order.length : index;
  };
  return items.toSorted((a, b) => place(a) - place(b));
}

/** Ставит вкладку рядом с другой. keys — все вкладки в том порядке, в каком они видны. */
export function moveTab(keys: string[], key: string, target: string, after: boolean): string[] {
  if (key === target) return keys;
  const rest = keys.filter((item) => item !== key);
  const index = rest.indexOf(target);
  if (index < 0) return keys;
  return rest.toSpliced(index + Number(after), 0, key);
}
