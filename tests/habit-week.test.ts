import { describe, expect, it } from "vitest";
import { isHabitDay, readSchedule } from "@/lib/rules/habit-days";
import { habitStats, runUntil } from "@/lib/rules/habit-stats";
import {
  isAwaited,
  isIdle,
  isPressing,
  skipsLeft,
  weekCount,
  weekRuns,
} from "@/lib/rules/habit-week";
import { marked } from "@/lib/rules/habit-goal";

// 2026-12-07, 14 и 21 — понедельники.
const none = new Set<string>();
const three = { times: 3 };
const past = (text: string) => [...text].map((mark) => mark === "x");
const habit = { weekdays: three, done: false, past: past("......"), streak: 2 };

describe("несколько раз в неделю", () => {
  it("расписание: от одного до шести, семь — каждый день", () => {
    expect(readSchedule(three)).toEqual(three);
    expect(readSchedule({ times: 7 })).toBeNull();
    for (const times of [0, 8, 1.5, "3"]) expect(readSchedule({ times })).toBeUndefined();
    expect(isHabitDay(three, "2026-12-09")).toBe(true);
  });

  it("считает отметки только этой недели", () => {
    expect(weekCount({ past: past("xxxxxx"), done: true }, "2026-12-14")).toBe(1);
    expect(weekCount({ past: past("xxxxxx"), done: false }, "2026-12-16")).toBe(2);
    expect(weekCount({ past: past("xxxxxx"), done: true }, "2026-12-20")).toBe(7);
  });

  it("стрик растёт на третьей отметке, а не на каждой", () => {
    const mark = (days: string) =>
      marked({ ...habit, past: past(days) }, { done: true }, "2026-12-18").streak;
    expect(mark("....x.")).toBe(2);
    expect(mark("...xx.")).toBe(3);
    expect(mark("..xxxx")).toBe(2);
  });

  it("недели подряд: незаконченная не рвёт, неполная рвёт", () => {
    const days = ["07", "08", "09", "14", "16", "20", "21"].map((day) => `2026-12-${day}`);
    const run = (until: string, free = none) => weekRuns(days, until, 3, free, {});
    expect(run("2026-12-08").run).toBe(0);
    expect(run("2026-12-09").run).toBe(1);
    expect(run("2026-12-21")).toEqual({ run: 2, best: 2 });
    expect(run("2026-12-27")).toEqual({ run: 0, best: 2 });
    // Два дня прощены — нужна одна отметка: неделя стрик не рвёт, но и не растит.
    expect(run("2026-12-27", new Set(["2026-12-22", "2026-12-23"])).run).toBe(2);
    expect(weekRuns([], "2026-12-27", 3, none, {}).run).toBe(0);
  });

  it("завёл посреди недели — неполная первая не сгорает", () => {
    const period = { starts: "2026-12-11" };
    expect(weekRuns(["2026-12-12"], "2026-12-13", 3, none, period).run).toBe(0);
    const days = ["2026-12-12", "2026-12-14", "2026-12-15", "2026-12-16"];
    expect(weekRuns(days, "2026-12-20", 3, none, period).run).toBe(1);
  });

  it("сила: неделя впереди ещё не отстала, лишние отметки чужую не закрывают", () => {
    const rate = (days: string[], today: string) =>
      habitStats(days, today, "2026-12-07", three).strength;
    const full = ["2026-12-07", "2026-12-08", "2026-12-09"];
    expect(rate(full, "2026-12-14")).toBe(1);
    expect(rate([...full, "2026-12-10", "2026-12-11"], "2026-12-20")).toBe(0.5);
  });

  it("день её не ждёт, а в конце недели откладывать некуда", () => {
    expect(isAwaited(habit, "2026-12-14")).toBe(false);
    expect(isPressing(habit, "2026-12-17")).toBe(false);
    expect(isPressing(habit, "2026-12-18")).toBe(true);
    expect(isIdle({ ...habit, past: past("...xxx") }, "2026-12-17")).toBe(true);
  });
});

describe("пропуск дня", () => {
  const today = "2026-12-16";

  it("два в месяц, сегодняшний сам себе не мешает", () => {
    expect(skipsLeft([], today)).toBe(2);
    expect(skipsLeft(["2026-11-30", "2026-12-01", today], today)).toBe(1);
    expect(skipsLeft(["2026-12-01", "2026-12-02"], today)).toBe(0);
  });

  it("стрик не рвёт и не растит, силу не снижает", () => {
    const days = ["2026-12-13", "2026-12-14", "2026-12-16"];
    const skips = new Set(["2026-12-15"]);
    expect(runUntil(days, today, null, skips)).toBe(3);
    const stats = habitStats(days, today, "2026-12-13", null, {}, skips);
    expect(stats).toMatchObject({ bestRun: 3, strength: 1 });
    expect(habitStats(days, today, "2026-12-13")).toMatchObject({ bestRun: 2, strength: 0.75 });
  });

  it("отметил — пропуск вернулся", () => {
    const skipped = { ...habit, weekdays: null, skips: ["2026-12-01", today] };
    expect(isIdle(skipped, today)).toBe(true);
    expect(marked(skipped, { done: true }, today).skips).toEqual(["2026-12-01"]);
    expect(marked(skipped, { done: false }, today).skips).toHaveLength(2);
  });
});
