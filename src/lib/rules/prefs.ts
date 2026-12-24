import { t } from "@/lib/i18n";
import {
  type Appearance,
  DEFAULT_LOOK,
  DEFAULT_THEME,
  isAccent,
  isLook,
  isTheme,
  type Look,
  readableAccent,
  type Theme,
} from "./appearance";
import { RuleError } from "./error";
import { DEFAULT_NOTIFY, notifyOf, type NotifyPrefs, readNotify } from "./notify-prefs";
import { DEFAULT_PRIVACY, type Privacy, privacyOf, readPrivacy } from "./privacy";
import { type Colors, DEFAULT_PALETTE, isPalette, type Palette, readColors } from "./palette";

/**
 * points — очки открывают игры; score — очки есть, игр нет; tracker — очков нет, игры только считаются;
 * tasks — без очков и игр: дела, привычки и сон.
 */
export const POINTS_MODES = ["points", "score", "tracker", "tasks"] as const;
export type PointsMode = (typeof POINTS_MODES)[number];

/** Видны ли в этом режиме очки. */
export const hasPoints = (mode: string) => mode === "points" || mode === "score";
/** Есть ли в этом режиме игры. */
export const hasGames = (mode: string) => mode === "points" || mode === "tracker";

/** Разделы, которые можно поставить в нижнее меню телефона. */
export const MOBILE_TABS = [
  "tasks",
  "focus",
  "games",
  "sleep",
  "habits",
  "me",
  "progress",
  "people",
  "settings",
] as const;
export type MobileTab = (typeof MOBILE_TABS)[number];
/** Больше внизу не помещается удобно, вместе с «Я». */
export const MAX_MOBILE_TABS = 5;

/** Лишнее, выбранное до этого предела, уходит в «Пульт». «Я» остаётся: через него всё и открывают. */
function fitTabs(tabs: MobileTab[]): MobileTab[] {
  if (tabs.length <= MAX_MOBILE_TABS) return tabs;
  const others = tabs.filter((key) => key !== "me");
  return tabs.includes("me")
    ? [...others.slice(0, MAX_MOBILE_TABS - 1), "me"]
    : others.slice(0, MAX_MOBILE_TABS);
}

/** Цель дня в «Делах»: plan — строка плана, games — плашка с играми после дела, off — нигде. */
export const GOAL_VIEWS = ["plan", "games", "off"] as const;
export type GoalView = (typeof GOAL_VIEWS)[number];
/** Свой план очков на день: только для показа, правила дня от него не меняются. */
export const DAY_PLANS = [20, 30, 40, 50, 60] as const;

export interface Prefs extends Appearance {
  pointsMode: PointsMode;
  /** Спрашивать очки при создании дела. */
  askPoints: boolean;
  /** Привычки и в «Сегодня». */
  habitsInToday: boolean;
  mobileTabs: MobileTab[];
  goalView: GoalView;
  dayPlan: number;
  notify: NotifyPrefs;
  /** Что видят друзья и остальные. */
  privacy: Privacy;
}

export const DEFAULT_PREFS: Prefs = {
  pointsMode: "points",
  askPoints: false,
  habitsInToday: false,
  mobileTabs: ["tasks", "focus", "habits", "me"],
  goalView: "plan",
  dayPlan: 30,
  notify: DEFAULT_NOTIFY,
  privacy: DEFAULT_PRIVACY,
  look: DEFAULT_LOOK,
  theme: DEFAULT_THEME,
  accent: null,
  palette: DEFAULT_PALETTE,
  colors: {},
};

const isMode = (value: unknown): value is PointsMode => POINTS_MODES.includes(value as PointsMode);
const isTab = (value: unknown): value is MobileTab => MOBILE_TABS.includes(value as MobileTab);
const isView = (value: unknown): value is GoalView => GOAL_VIEWS.includes(value as GoalView);
const isPlan = (value: unknown): value is number => DAY_PLANS.some((plan) => plan === value);

/** Настройки из базы. Неизвестное значение — как по умолчанию. */
export function prefsOf(row: {
  points_mode: string;
  ask_points: boolean;
  habits_in_today: boolean;
  mobile_tabs: string[];
  goal_view?: string;
  day_plan?: number;
  look?: string;
  theme?: string;
  accent?: string | null;
  palette?: string;
  colors?: unknown;
  notify?: unknown;
  privacy?: unknown;
}): Prefs {
  const tabs = fitTabs(row.mobile_tabs.filter(isTab));
  return {
    pointsMode: isMode(row.points_mode) ? row.points_mode : DEFAULT_PREFS.pointsMode,
    askPoints: row.ask_points,
    habitsInToday: row.habits_in_today,
    mobileTabs: tabs.length ? tabs : DEFAULT_PREFS.mobileTabs,
    goalView: isView(row.goal_view) ? row.goal_view : DEFAULT_PREFS.goalView,
    dayPlan: row.day_plan ?? DEFAULT_PREFS.dayPlan,
    look: isLook(row.look) ? row.look : DEFAULT_PREFS.look,
    theme: isTheme(row.theme) ? row.theme : DEFAULT_PREFS.theme,
    accent: isAccent(row.accent) ? row.accent : null,
    palette: isPalette(row.palette) ? row.palette : DEFAULT_PREFS.palette,
    colors: readColors(row.colors),
    notify: notifyOf(row.notify),
    privacy: privacyOf(row.privacy),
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
    goal_view?: GoalView;
    day_plan?: number;
    look?: Look;
    theme?: Theme;
    accent?: string | null;
    palette?: Palette;
    colors?: Colors;
    notify?: Partial<NotifyPrefs>;
    privacy?: Partial<Privacy>;
  } = {};
  if (body.look !== undefined) {
    if (!isLook(body.look)) throw invalid();
    row.look = body.look;
  }
  if (body.theme !== undefined) {
    if (!isTheme(body.theme)) throw invalid();
    row.theme = body.theme;
  }
  if (body.accent !== undefined) {
    if (body.accent !== null && !isAccent(body.accent)) throw invalid();
    // Тёмный цвет поднимаем и здесь: на акценте лежит тёмный текст.
    row.accent = body.accent && readableAccent(body.accent);
  }
  if (body.palette !== undefined) {
    if (!isPalette(body.palette)) throw invalid();
    row.palette = body.palette;
  }
  if (body.colors !== undefined) {
    const colors = readColors(body.colors);
    // Лишний ключ или не цвет — ошибка, а не молча пропавшая настройка.
    if (Object.keys(colors).length !== Object.keys(Object(body.colors)).length) throw invalid();
    row.colors = colors;
  }
  if (body.notify !== undefined) {
    const notify = readNotify(body.notify);
    if (Object.keys(notify).length !== Object.keys(Object(body.notify)).length) throw invalid();
    row.notify = notify;
  }
  if (body.privacy !== undefined) {
    const privacy = readPrivacy(body.privacy);
    if (Object.keys(privacy).length !== Object.keys(Object(body.privacy)).length) throw invalid();
    row.privacy = privacy;
  }
  if (body.goalView !== undefined) {
    if (!isView(body.goalView)) throw invalid();
    row.goal_view = body.goalView;
  }
  if (body.dayPlan !== undefined) {
    if (!isPlan(body.dayPlan)) throw invalid();
    row.day_plan = body.dayPlan;
  }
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
    if (unique.length < 1) throw new RuleError(t("В меню нужен хотя бы один раздел"), 400);
    if (unique.length > MAX_MOBILE_TABS) {
      throw new RuleError(t("В меню помещается не больше пяти разделов"), 400);
    }
    row.mobile_tabs = unique;
  }
  if (Object.keys(row).length === 0) throw invalid();
  return row;
}
