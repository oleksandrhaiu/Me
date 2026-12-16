import { describe, expect, it } from "vitest";
import { parseSettings } from "@/lib/rules/settings";

const VALID = {
  weekday_bed_start: "22:30",
  weekday_bed_end: "00:30",
  weekday_wake_start: "06:30",
  weekday_wake_end: "08:30",
  weekend_bed_start: "22:30",
  weekend_bed_end: "01:30",
  weekend_wake_start: "06:30",
  weekend_wake_end: "10:30",
  min_sleep_minutes: 420,
  weekday_limit_minutes: 120,
  weekend_limit_minutes: 120,
  penalty_limit_minutes: 45,
  emergency_limit_minutes: 60,
  habit_bonus_minutes: 15,
  penalty_enabled: true,
  sick_day_grants_bank: true,
  urge_plan: "",
  timezone: "Europe/Kyiv",
  day_close_time: "04:00",
};

const parse = (changes: Record<string, unknown>) => () => parseSettings({ ...VALID, ...changes });

describe("настройки", () => {
  it("принимают значения по умолчанию и отбрасывают лишнее", () => {
    const { profile, settings } = parse({ user_id: "чужой", emergency_monthly_limit: 99 })();
    expect(profile).toEqual({ timezone: "Europe/Kyiv", day_close_time: "04:00" });
    expect(settings).toMatchObject({ weekday_limit_minutes: 120 });
    expect(settings).not.toHaveProperty("user_id");
    expect(settings).not.toHaveProperty("emergency_monthly_limit");
  });

  it("разрешают отбой после полуночи и до самого закрытия дня", () => {
    expect(parse({ weekend_bed_start: "00:30", weekend_bed_end: "04:00" })).not.toThrow();
  });

  it("не дают окнам сна противоречить друг другу", () => {
    expect(parse({ weekday_wake_end: "06:30" })).toThrow(/подъёма/);
    expect(parse({ weekday_bed_end: "05:00" })).toThrow(/до закрытия дня/);
    expect(parse({ weekday_bed_start: "08:00" })).toThrow(/после полудня/);
    expect(parse({ weekend_wake_end: "23:00" })).toThrow(/после окна подъёма/);
  });

  it("проверяют формат", () => {
    expect(parse({ weekday_bed_start: "25:00" })).toThrow(/ЧЧ:ММ/);
    expect(parse({ weekday_limit_minutes: -1 })).toThrow(/Минуты/);
    expect(parse({ weekday_limit_minutes: 1.5 })).toThrow(/Минуты/);
    expect(parse({ timezone: "Mars/Olympus" })).toThrow(/пояса/);
    expect(parse({ day_close_time: "13:00" })).toThrow(/до полудня/);
    expect(parse({ penalty_enabled: "да" })).toThrow(/переключателя/);
  });
});
