import { describe, expect, it } from "vitest";
import { duePassed } from "@/lib/rules/tasks";
import { readReminds, readRemindTimes, remindsOf, remindTimesOf } from "@/lib/rules/repeat";

describe("напоминания", () => {
  it("у задачи: по порядку, без повторов, чужие числа не берём", () => {
    expect(readReminds([60, 0, 60])).toEqual([0, 60]);
    expect(readReminds([7])).toBeUndefined();
    expect(readReminds("0")).toBeUndefined();
  });

  it("у привычки: сколько угодно, но не больше 24 в день", () => {
    expect(readRemindTimes(["20:00", "08:00", "20:00"])).toEqual(["08:00", "20:00"]);
    expect(readRemindTimes(["25:00"])).toBeUndefined();
    const many = Array.from({ length: 25 }, (_, index) => `10:${index + 10}`);
    expect(readRemindTimes(many)).toBeUndefined();
  });

  it("страница, открытая до обновления, шлёт одно напоминание", () => {
    expect(remindsOf({ remind: 15 })).toEqual([15]);
    expect(remindsOf({ remind: null })).toEqual([]);
    expect(remindsOf({ title: "Чай" })).toBeUndefined();
    expect(() => remindsOf({ reminds: [3] })).toThrow();
    expect(remindTimesOf({ remind: "09:00" })).toEqual(["09:00"]);
    expect(remindTimesOf({ remind: null })).toEqual([]);
    expect(remindTimesOf({ name: "Вода" })).toBeUndefined();
  });

  it("время прошло — задача просрочена в тот же день, если не сделана", () => {
    const task = { day: "2026-12-24", time: "03:43" };
    const at = (iso: string) => duePassed(task, "Europe/Kyiv", Date.parse(iso));
    expect(at("2026-12-24T01:43:30Z")).toBe(false);
    expect(at("2026-12-24T01:44:00Z")).toBe(true);
    const later = Date.parse("2026-12-24T01:53:00Z");
    expect(duePassed({ ...task, done: true }, "Europe/Kyiv", later)).toBe(false);
    expect(duePassed({ ...task, time: null }, "Europe/Kyiv", later)).toBe(false);
  });
});
