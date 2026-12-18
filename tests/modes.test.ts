import { describe, expect, it } from "vitest";
import { evaluateGate, FREE_PLAY_MINUTES, type GateInput } from "@/lib/rules/gate";
import { DEFAULT_PREFS, readPrefs } from "@/lib/rules/prefs";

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
    expect(() => readPrefs({ mobileTabs: ["tasks", "focus", "games", "sleep"] })).toThrow();
    expect(() => readPrefs({ pointsMode: "chaos" })).toThrow();
    expect(() => readPrefs({})).toThrow();
    expect(DEFAULT_PREFS.mobileTabs).toHaveLength(3);
  });
});
