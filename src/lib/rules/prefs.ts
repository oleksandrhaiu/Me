import { t } from "@/lib/i18n";
import { RuleError } from "./error";

/**
 * points — очки открывают игры; tracker — очков нет, игры только считаются;
 * tasks — без очков и игр: дела, привычки и сон.
 */
export const POINTS_MODES = ["points", "tracker", "tasks"] as const;
export type PointsMode = (typeof POINTS_MODES)[number];

/** Разделы, которые можно поставить в нижнее меню телефона. */
export const MOBILE_TABS = ["tasks", "focus", "games", "sleep", "habits", "me"] as const;
export type MobileTab = (typeof MOBILE_TABS)[number];
export const MAX_MOBILE_TABS = 3;

export interface Prefs {
  pointsMode: PointsMode;
  /** Спрашивать очки при создании дела. */
  askPoints: boolean;
  /** Привычки и в «Сегодня». */
  habitsInToday: boolean;
  mobileTabs: MobileTab[];
}

export const DEFAULT_PREFS: Prefs = {
  pointsMode: "points",
  askPoints: false,
  habitsInToday: true,
  mobileTabs: ["tasks", "focus", "habits"],
};

const isMode = (value: unknown): value is PointsMode => POINTS_MODES.includes(value as PointsMode);
const isTab = (value: unknown): value is MobileTab => MOBILE_TABS.includes(value as MobileTab);

/** Настройки из базы. Неизвестное значение — как по умолчанию. */
export function prefsOf(row: {
  points_mode: string;
  ask_points: boolean;
  habits_in_today: boolean;
  mobile_tabs: string[];
}): Prefs {
  const tabs = row.mobile_tabs.filter(isTab);
  return {
    pointsMode: isMode(row.points_mode) ? row.points_mode : DEFAULT_PREFS.pointsMode,
    askPoints: row.ask_points,
    habitsInToday: row.habits_in_today,
    mobileTabs: tabs.length ? tabs : DEFAULT_PREFS.mobileTabs,
  };
}

/** Изменение из запроса: только известные поля и только допустимые значения. */
export function readPrefs(body: Record<string, unknown>) {
  const invalid = () => new RuleError(t("Неверный запрос"), 400);
  const row: {
    points_mode?: PointsMode;
    ask_points?: boolean;
    habits_in_today?: boolean;
    mobile_tabs?: MobileTab[];
  } = {};
  if (body.pointsMode !== undefined) {
    if (!isMode(body.pointsMode)) throw invalid();
    row.points_mode = body.pointsMode;
  }
  for (const [key, column] of [
    ["askPoints", "ask_points"],
    ["habitsInToday", "habits_in_today"],
  ] as const) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== "boolean") throw invalid();
    row[column] = body[key];
  }
  if (body.mobileTabs !== undefined) {
    const tabs = body.mobileTabs;
    if (!Array.isArray(tabs) || !tabs.every(isTab)) throw invalid();
    const unique = [...new Set(tabs)];
    if (unique.length < 1 || unique.length > MAX_MOBILE_TABS) {
      throw new RuleError(t("В меню от одного до трёх разделов"), 400);
    }
    row.mobile_tabs = unique;
  }
  if (Object.keys(row).length === 0) throw invalid();
  return row;
}
