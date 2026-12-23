import { describe, expect, it } from "vitest";
import {
  isDue,
  isHabitDay,
  isPeriod,
  readSchedule,
  scheduleOf,
  sinceOf,
  weekdayOf,
} from "@/lib/rules/habit-days";
import { runUntil } from "@/lib/rules/habit-stats";

describe("дни недели привычки", () => {
  it("считает день недели с понедельника", () => {
    expect(weekdayOf("2026-12-14")).toBe(1);
    expect(weekdayOf("2026-12-20")).toBe(7);
    expect(isHabitDay([1, 3, 5], "2026-12-16")).toBe(true);
    expect(isHabitDay([1, 3, 5], "2026-12-17")).toBe(false);
    expect(isHabitDay(null, "2026-12-17")).toBe(true);
  });

  it("читает дни из запроса", () => {
    expect(readSchedule([5, 1, 3, 3])).toEqual([1, 3, 5]);
    expect(readSchedule([1, 2, 3, 4, 5, 6, 7])).toBeNull();
    expect(readSchedule(null)).toBeNull();
    expect(readSchedule([])).toBeUndefined();
    expect(readSchedule([0])).toBeUndefined();
    expect(readSchedule("пн")).toBeUndefined();
  });
});

describe("расписание сложнее дней недели", () => {
  // 21 декабря 2026 — понедельник.
  const twoWeeks = {
    weeks: [
      [1, 3, 5],
      [2, 4, 6],
    ],
    start: "2026-12-21",
  };

  it("недели идут по кругу, в том числе до начала", () => {
    expect(isHabitDay(twoWeeks, "2026-12-21")).toBe(true);
    expect(isHabitDay(twoWeeks, "2026-12-22")).toBe(false);
    expect(isHabitDay(twoWeeks, "2026-12-29")).toBe(true);
    expect(isHabitDay(twoWeeks, "2027-01-04")).toBe(true);
    expect(isHabitDay(twoWeeks, "2026-12-15")).toBe(true);
    expect(isHabitDay(twoWeeks, "2026-12-14")).toBe(false);
  });

  it("раз в несколько дней", () => {
    const every = { every: 3, start: "2026-12-22" };
    const days = ["2026-12-19", "2026-12-20", "2026-12-22", "2026-12-23", "2026-12-25"];
    expect(days.map((day) => isHabitDay(every, day))).toEqual([true, false, true, false, true]);
  });

  it("читается из запроса и упрощается", () => {
    expect(readSchedule({ ...twoWeeks, start: "2026-12-23" })).toEqual(twoWeeks);
    expect(readSchedule({ weeks: [[1], [1]], start: "2026-12-21" })).toEqual([1]);
    expect(readSchedule({ weeks: [[], []], start: "2026-12-21" })).toBeUndefined();
    expect(readSchedule({ weeks: [[8]], start: "2026-12-21" })).toBeUndefined();
    expect(readSchedule({ every: 1, start: "2026-12-21" })).toBeNull();
    expect(readSchedule({ every: 31, start: "2026-12-21" })).toBeUndefined();
    expect(readSchedule({ every: 2, start: "2026-02-30" })).toBeUndefined();
    expect(readSchedule({ every: 2 })).toBeUndefined();
  });

  it("из базы: сложное важнее дней недели", () => {
    expect(scheduleOf({ weekdays: [1], schedule: null })).toEqual([1]);
    expect(scheduleOf({ weekdays: null, schedule: twoWeeks })).toEqual(twoWeeks);
    expect(scheduleOf({ weekdays: null })).toBeNull();
  });
});

describe("стрик после правки прошлого дня", () => {
  const days = ["2026-12-14", "2026-12-16", "2026-12-18", "2026-12-20"];

  it("рвётся на пропуске, а не на выходном и не на больничном", () => {
    expect(runUntil(days, "2026-12-20", null, new Set())).toBe(1);
    expect(runUntil(days, "2026-12-20", { every: 2, start: "2026-12-14" }, new Set())).toBe(4);
    expect(runUntil(days, "2026-12-20", null, new Set(["2026-12-19"]))).toBe(2);
    expect(runUntil(days, "2026-12-21", null, new Set())).toBe(0);
    expect(runUntil([], "2026-12-21", null, new Set())).toBe(0);
  });
});

describe("начало и срок", () => {
  const habit = { weekdays: null, starts: "2026-12-10", ends: "2026-12-12" };

  it("привычка нужна только между ними, включая оба дня", () => {
    const days = ["2026-12-09", "2026-12-10", "2026-12-12", "2026-12-13"];
    expect(days.map((day) => isDue(habit, day))).toEqual([false, true, true, false]);
    expect(isDue({ weekdays: [1] }, "2026-12-14")).toBe(true);
    expect(isDue({ ...habit, weekdays: [1] }, "2026-12-11")).toBe(false);
  });

  it("срок бывает только вместе с началом и не раньше него", () => {
    expect(isPeriod({})).toBe(true);
    expect(isPeriod({ starts: "2026-12-10" })).toBe(true);
    expect(isPeriod({ starts: "2026-12-10", ends: "2026-12-10" })).toBe(true);
    expect(isPeriod({ starts: "2026-12-10", ends: "2026-12-09" })).toBe(false);
    expect(isPeriod({ ends: "2026-12-10" })).toBe(false);
    expect(isPeriod({ starts: "2026-01-01", ends: "2029-01-01" })).toBe(false);
  });

  it("выбранное начало важнее дня, когда завели, и ранних отметок", () => {
    expect(sinceOf("2026-12-05", "2026-12-10", "2026-12-01")).toBe("2026-12-05");
    expect(sinceOf(null, "2026-12-10", "2026-12-01")).toBe("2026-12-01");
    expect(sinceOf(null, "2026-12-10")).toBe("2026-12-10");
  });
});
