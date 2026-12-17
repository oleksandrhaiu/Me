import { describe, expect, it } from "vitest";
import { assertWindows, parseSettings } from "@/lib/rules/settings";

const WINDOWS = {
  weekday_bed_start: "22:30",
  weekday_bed_end: "00:30",
  weekday_wake_start: "06:30",
  weekday_wake_end: "08:30",
  weekend_bed_start: "22:30",
  weekend_bed_end: "01:30",
  weekend_wake_start: "06:30",
  weekend_wake_end: "10:30",
};
const VALID = {
  minutes_per_point: 3,
  weekday_limit_minutes: 120,
  weekend_limit_minutes: 120,
  penalty_limit_minutes: 45,
  emergency_limit_minutes: 60,
  habit_bonus_minutes: 15,
  penalty_enabled: true,
  sick_day_grants_bank: true,
  timezone: "Europe/Kyiv",
  day_close_time: "04:00",
};

const parse = (changes: Record<string, unknown>) => () =>
  parseSettings({ ...VALID, ...changes }, WINDOWS);
const windows = (changes: Partial<typeof WINDOWS>) => () =>
  assertWindows({ ...WINDOWS, ...changes }, "04:00:00");

describe("настройки", () => {
  it("принимают значения по умолчанию и отбрасывают лишнее", () => {
    const { profile, settings } = parse({ user_id: "чужой", emergency_monthly_limit: 99 })();
    expect(profile).toEqual({ timezone: "Europe/Kyiv", day_close_time: "04:00" });
    expect(settings).toMatchObject({ weekday_limit_minutes: 120 });
    expect(settings).not.toHaveProperty("user_id");
    expect(settings).not.toHaveProperty("emergency_monthly_limit");
  });

  it("разрешают отбой после полуночи и до самого закрытия дня", () => {
    expect(windows({ weekend_bed_start: "00:30", weekend_bed_end: "04:00" })).not.toThrow();
  });

  it("не дают окнам сна противоречить друг другу", () => {
    expect(windows({ weekday_wake_end: "06:30" })).toThrow(/подъём слишком/);
    expect(windows({ weekday_bed_end: "05:00" })).toThrow(/слишком поздний отбой/);
    expect(windows({ weekday_bed_start: "08:00" })).toThrow(/вечером/);
    expect(windows({ weekend_wake_end: "23:00" })).toThrow(/после подъёма/);
  });

  it("не дают перенести закрытие дня внутрь окна сна", () => {
    expect(parse({ day_close_time: "07:00" })).toThrow(/подъём слишком/);
  });

  it("не дают поставить абсурдное время", () => {
    expect(parse({ minutes_per_point: 10 })).toThrow(/курса/);
    expect(parse({ weekday_limit_minutes: 240 })).not.toThrow();
    expect(parse({ weekday_limit_minutes: 600 })).toThrow(/много/);
    expect(parse({ weekday_limit_minutes: 30 })).toThrow(/дольше, чем в обычный день/);
  });

  it("проверяют формат", () => {
    expect(parse({ day_close_time: "25:00" })).toThrow(/ЧЧ:ММ/);
    expect(parse({ weekday_limit_minutes: -1 })).toThrow(/Минуты/);
    expect(parse({ weekday_limit_minutes: 1.5 })).toThrow(/Минуты/);
    expect(parse({ timezone: "Mars/Olympus" })).toThrow(/пояса/);
    expect(parse({ day_close_time: "13:00" })).toThrow(/до полудня/);
    expect(parse({ penalty_enabled: "да" })).toThrow(/переключателя/);
  });
});
