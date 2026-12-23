import { describe, expect, it } from "vitest";
import {
  DEFAULT_NOTIFY,
  dailyTime,
  isQuiet,
  isWanted,
  notifyOf,
  notifyOffer,
} from "@/lib/rules/notify-prefs";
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
  it("тихие часы идут через полночь, план ждёт их конца", () => {
    const prefs = notifyOf({ quiet: true, dailyAt: "07:00" });
    expect(["22:59", "23:00", "03:00", "07:59", "08:00"].map((at) => isQuiet(at, prefs))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(isQuiet("13:30", { ...prefs, quietFrom: "13:00", quietTo: "14:00" })).toBe(true);
    expect(isQuiet("03:00", notifyOf({}))).toBe(false);
    expect(dailyTime(prefs)).toBe("08:00");
    expect(dailyTime({ ...prefs, quiet: false })).toBe("07:00");
    expect(isWanted("friend:1", notifyOf({ friends: false }))).toBe(false);
  });
  it("запрос с чужим ключом или неверным временем не проходит", () => {
    expect(readPrefs({ notify: { ...DEFAULT_NOTIFY, wake: false } })).toEqual({
      notify: { ...DEFAULT_NOTIFY, wake: false },
    });
    expect(() => readPrefs({ notify: { spam: true } })).toThrow();
    expect(() => readPrefs({ notify: { dailyAt: "25:00" } })).toThrow();
  });
});

describe("предложение включить уведомления", () => {
  it("время спрашиваем один раз на аккаунт, на другом устройстве — только разрешение", () => {
    expect(notifyOffer(notifyOf({}).asked, "off")).toBe("full");
    // Время выбрали до того, как появилась отметка.
    expect(notifyOffer(notifyOf({ dailyAt: "09:00" }).asked, "off")).toBe("short");
    expect(notifyOffer("on", "off")).toBe("short");
    expect(notifyOffer("on", "app")).toBeNull();
    expect(notifyOffer(null, "app")).toBe("full");
  });

  it("после отказа и где уже включено или запрещено не спрашиваем", () => {
    expect(notifyOffer("off", "off")).toBeNull();
    for (const status of ["on", "denied", "unsupported"]) {
      expect(notifyOffer(null, status)).toBeNull();
    }
  });
});
