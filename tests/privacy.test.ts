import { describe, expect, it } from "vitest";
import { habitsRate } from "@/lib/rules/habit-stats";
import { readPrefs } from "@/lib/rules/prefs";
import { DEFAULT_PRIVACY, privacyOf, visibleTo } from "@/lib/rules/privacy";

describe("приватность", () => {
  it("по умолчанию видно всё, незнакомое пропускаем", () => {
    expect(privacyOf(undefined)).toEqual(DEFAULT_PRIVACY);
    expect(privacyOf({ habits: false, points: "нет", чужое: false })).toEqual({
      ...DEFAULT_PRIVACY,
      habits: false,
    });
  });

  it("себе видно всё, другу — что не скрыто", () => {
    expect(visibleTo("a", "a", { tasks: false }).tasks).toBe(true);
    expect(visibleTo("b", "a", { tasks: false }).tasks).toBe(false);
  });

  it("неверную настройку сервер не принимает", () => {
    expect(readPrefs({ privacy: { search: false } })).toEqual({ privacy: { search: false } });
    expect(() => readPrefs({ privacy: { search: 0 } })).toThrow();
    expect(() => readPrefs({ privacy: { чужое: true } })).toThrow();
  });
});

describe("выполнение всех привычек", () => {
  const today = "2026-01-07";
  it("общий процент: у каждой привычки свои нужные дни", () => {
    expect(habitsRate([], today)).toBeNull();
    expect(
      habitsRate(
        [
          { days: ["2026-01-06", "2026-01-07"], since: "2026-01-06", schedule: null },
          { days: [], since: "2026-01-06", schedule: null },
        ],
        today,
      ),
    ).toBe(50);
    // Только по средам: остальные дни не в счёт.
    expect(habitsRate([{ days: [today], since: "2026-01-01", schedule: [3] }], today)).toBe(100);
  });
});
