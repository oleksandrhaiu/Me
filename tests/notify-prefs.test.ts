import { describe, expect, it } from "vitest";
import { DEFAULT_NOTIFY, isWanted, notifyOf } from "@/lib/rules/notify-prefs";
import { readPrefs } from "@/lib/rules/prefs";

describe("настройки уведомлений", () => {
  it("чего нет или что сломано — как по умолчанию", () => {
    expect(notifyOf(undefined)).toEqual(DEFAULT_NOTIFY);
    expect(notifyOf({ wake: false, dailyAt: "99:00", bed: "no" })).toEqual({
      ...DEFAULT_NOTIFY,
      wake: false,
    });
  });
  it("выключенное не шлём, у задач и фокуса в виде есть номер", () => {
    const prefs = notifyOf({ task: false, sessionEnd: false });
    expect(isWanted("task:1", prefs)).toBe(false);
    expect(isWanted("session_end", prefs)).toBe(false);
    expect(isWanted("session_10", prefs)).toBe(true);
    expect(isWanted("focus:1", prefs)).toBe(true);
    expect(isWanted("daily", prefs)).toBe(true);
  });
  it("запрос с чужим ключом или неверным временем не проходит", () => {
    expect(readPrefs({ notify: { ...DEFAULT_NOTIFY, wake: false } })).toEqual({
      notify: { ...DEFAULT_NOTIFY, wake: false },
    });
    expect(() => readPrefs({ notify: { spam: true } })).toThrow();
    expect(() => readPrefs({ notify: { dailyAt: "25:00" } })).toThrow();
  });
});
