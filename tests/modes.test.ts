import { describe, expect, it } from "vitest";
import { evaluateGate, FREE_PLAY_MINUTES, type GateInput } from "@/lib/rules/gate";
import {
  DEFAULT_PREFS,
  MOBILE_TABS,
  hasGames,
  hasPoints,
  POINTS_MODES,
  prefsOf,
  readPrefs,
} from "@/lib/rules/prefs";
import { goalHint } from "@/components/today/day-goal";

const input = (points_mode: string): GateInput => ({
  mode: "normal",
  grace: null,
  sleep: "pending",
  points: { total: 0 },
  usedMinutes: 30,
  inSession: false,
  weekendBankMinutes: 0,
  emergencyMinutes: null,
  settings: {
    minutes_per_point: 3,
    weekday_limit_minutes: 120,
    weekend_limit_minutes: 120,
    penalty_enabled: true,
    penalty_limit_minutes: 45,
    sick_day_grants_bank: true,
    points_mode,
  },
});

describe("режимы очков", () => {
  it("с очками игры закрыты, пока нет сна и очков", () => {
    expect(evaluateGate(input("points")).status).toBe("LOCKED_SLEEP");
  });

  it("без очков игры открыты и только считаются", () => {
    expect(evaluateGate(input("tracker"))).toMatchObject({
      status: "UNLOCKED",
      remainingMinutes: FREE_PLAY_MINUTES - 30,
    });
  });

  it("очки без игр: очки есть, минут нет", () => {
    expect(evaluateGate(input("score"))).toMatchObject({ status: "REST", remainingMinutes: 0 });
    expect(POINTS_MODES.filter(hasPoints)).toEqual(["points", "score"]);
    expect(POINTS_MODES.filter(hasGames)).toEqual(["points", "tracker"]);
    expect(readPrefs({ pointsMode: "score" })).toEqual({ points_mode: "score" });
  });

  it("без игр — отдых без минут", () => {
    expect(evaluateGate(input("tasks"))).toMatchObject({ status: "REST", remainingMinutes: 0 });
  });
});

describe("настройки", () => {
  it("принимают только известное", () => {
    expect(readPrefs({ pointsMode: "tracker", askPoints: true })).toEqual({
      points_mode: "tracker",
      ask_points: true,
    });
    expect(readPrefs({ mobileTabs: ["focus", "focus", "sleep"] })).toEqual({
      mobile_tabs: ["focus", "sleep"],
    });
    const five = MOBILE_TABS.slice(0, 5);
    expect(readPrefs({ mobileTabs: five })).toEqual({ mobile_tabs: five });
    expect(() => readPrefs({ mobileTabs: MOBILE_TABS.slice(0, 6) })).toThrow();
    expect(() => readPrefs({ pointsMode: "chaos" })).toThrow();
    expect(() => readPrefs({})).toThrow();
    expect(DEFAULT_PREFS.mobileTabs).toEqual(["tasks", "habits", "sleep", "me"]);
  });
});

describe("нижнее меню", () => {
  const saved = (mobile_tabs: string[]) =>
    prefsOf({ points_mode: "points", ask_points: false, habits_in_today: false, mobile_tabs })
      .mobileTabs;

  it("больше пяти не бывает, «Я» при этом остаётся", () => {
    expect(saved(["sleep", "me"])).toEqual(["sleep", "me"]);
    expect(saved([...MOBILE_TABS])).toEqual(["tasks", "focus", "games", "habits", "me"]);
    expect(saved(["tasks", "focus", "games", "sleep", "habits", "people"])).toHaveLength(5);
  });
});

describe("цель дня", () => {
  it("вид и план принимаются только из списка", () => {
    expect(readPrefs({ goalView: "games", dayPlan: 40 })).toEqual({
      goal_view: "games",
      day_plan: 40,
    });
    expect(() => readPrefs({ goalView: "big" })).toThrow();
    expect(() => readPrefs({ dayPlan: 33 })).toThrow();
    expect(DEFAULT_PREFS.goalView).toBe("plan");
  });

  it("подсказка: сначала сложные, не больше двух, остаток лёгкими", () => {
    expect(goalHint(0)).toBe("");
    expect(goalHint(30)).toBe("≈ 1 сложное и 1 среднее");
    expect(goalHint(15)).toBe("≈ 1 среднее и 1 лёгкое");
    expect(goalHint(3)).toBe("≈ 1 лёгкое");
    expect(goalHint(60)).toBe("≈ 2 сложных и 2 средних");
  });
});
