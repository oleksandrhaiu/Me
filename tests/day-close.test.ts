import { describe, expect, it } from "vitest";
import { closeDay, type DayCloseInput, type Streak } from "@/lib/rules/day-close";

// 2026-03-04 — среда, 2026-03-07 — суббота, 2026-03-08 — воскресенье.
const SETTINGS = {
  minutes_per_point: 1,
  weekday_limit_minutes: 120,
  weekend_limit_minutes: 120,
  penalty_enabled: true,
  penalty_limit_minutes: 45,
  sick_day_grants_bank: true,
};

const streak = (kind: Streak["kind"], habit_id: string | null = null): Streak => ({
  kind,
  habit_id,
  current: 4,
  best: 4,
  last_day: "2026-03-03",
});

function close(
  gate: Partial<DayCloseInput["gate"]> = {},
  input: Partial<Omit<DayCloseInput, "gate">> = {},
) {
  return closeDay({
    dayDate: "2026-03-04",
    gate: {
      mode: "normal",
      grace: null,
      sleep: "ok",
      points: { total: 120 },
      usedMinutes: 0,
      emergencyMinutes: null,
      settings: SETTINGS,
      ...gate,
    },
    slots: { total: 3, done: 3 },
    habits: [{ id: "h", bonusEligible: true, done: true }],
    streaks: [streak("sleep"), streak("slots"), streak("habit", "h")],
    bank: { minutes: 0, resetDay: null },
    habitBonusMinutes: 15,
    ...input,
  });
}

const currents = (result: ReturnType<typeof close>) => result.streaks.map((item) => item.current);
const missedHabit = { habits: [{ id: "h", bonusEligible: true, done: false }] };
const lazy = { points: { total: 29 } };

describe("стрики", () => {
  it("растут в удачный день и обновляют рекорд", () => {
    const result = close();
    expect(currents(result)).toEqual([5, 5, 5]);
    expect(result.day.points).toBe(120);
    expect(result.streaks[0]).toMatchObject({ best: 5, last_day: "2026-03-04" });
  });

  it("обнуляются при срыве, рекорд остаётся", () => {
    const result = close({ sleep: "failed", ...lazy }, missedHabit);
    expect(currents(result)).toEqual([0, 0, 0]);
    expect(result.streaks[0].best).toBe(4);
  });

  it("начинаются с первого дня", () => {
    expect(currents(close({}, { streaks: [] }))).toEqual([1, 1, 1]);
  });

  it("для стрика дел нужно 30 очков, число дел не важно", () => {
    expect(currents(close(lazy))[1]).toBe(0);
    expect(currents(close({ points: { total: 30 } }, { slots: { total: 9, done: 1 } }))[1]).toBe(5);
  });

  it("на больничном заморожены", () => {
    const result = close({ mode: "sick", sleep: "failed", ...lazy }, missedHabit);
    expect(currents(result)).toEqual([4, 4, 4]);
    expect(result.day).toMatchObject({ mode: "sick", gate_status: "REST" });
  });

  it("щадящий день сохраняет только то, на что потрачен", () => {
    const failed = { sleep: "failed" as const, ...lazy };
    expect(currents(close({ ...failed, grace: "sleep" }, missedHabit))).toEqual([4, 0, 0]);
    expect(currents(close({ ...failed, grace: "slots" }, missedHabit))).toEqual([0, 4, 0]);
    expect(currents(close({ ...failed, grace: "habit" }, missedHabit))).toEqual([0, 0, 4]);
    expect(close({ ...failed, grace: "sleep" }).day.mode).toBe("grace");
  });

  it("в выходной привычки её стрик ждёт, а отметка продлевает", () => {
    const rest = (done: boolean) => ({
      habits: [{ id: "h", bonusEligible: true, done, scheduled: false }],
    });
    expect(currents(close({}, rest(false)))[2]).toBe(4);
    expect(currents(close({}, rest(true)))[2]).toBe(5);
  });

  it("«раз в неделю» растёт на закрывшей неделю отметке, а сгорает только в воскресенье", () => {
    const week = (dayDate: string, count: number, done: boolean, free = 0) =>
      currents(
        close(
          {},
          {
            dayDate,
            habits: [{ id: "h", bonusEligible: true, done, week: { count, times: 3, free } }],
          },
        ),
      )[2];
    expect(week("2026-03-04", 2, true)).toBe(4);
    expect(week("2026-03-04", 3, true)).toBe(5);
    expect(week("2026-03-05", 4, true)).toBe(4);
    expect(week("2026-03-07", 1, false)).toBe(4);
    expect(week("2026-03-08", 2, false)).toBe(0);
    expect(week("2026-03-08", 2, false, 1)).toBe(4);
    expect(week("2026-03-08", 3, true)).toBe(5);
  });

  it("выходной без дел стрик не рвёт, с делами продлевает", () => {
    const weekend = { mode: "weekend" as const };
    expect(currents(close({ ...weekend, ...lazy }))[1]).toBe(4);
    expect(currents(close(weekend))[1]).toBe(5);
  });
});

describe("банк выходного дня", () => {
  const bank = (
    dayDate: string,
    minutes: number,
    resetDay: string | null,
    gate: Partial<DayCloseInput["gate"]> = {},
    habits: DayCloseInput["habits"] = [],
  ) => close(gate, { dayDate, habits, bank: { minutes, resetDay } }).bank;
  const habit = (done: boolean, bonusEligible = true) => ({ id: "h", done, bonusEligible });

  it("пополняется только за все привычки", () => {
    expect(bank("2026-03-04", 15, "2026-03-16", {}, [habit(true)]).minutes).toBe(30);
    expect(bank("2026-03-04", 15, "2026-03-16", {}, [habit(true), habit(false)]).minutes).toBe(15);
    expect(bank("2026-03-04", 15, "2026-03-16").minutes).toBe(15);
    expect(bank("2026-03-04", 0, null, {}, [habit(true), habit(false, false)]).minutes).toBe(15);
  });

  it("первое пополнение живёт не меньше недели", () => {
    expect(bank("2026-03-04", 0, null, {}, [habit(true)])).toEqual({
      minutes: 15,
      resetDay: "2026-03-16",
    });
  });

  it("тратится после основного лимита, трата продлевает остаток", () => {
    const played = (usedMinutes: number) => ({ mode: "weekend" as const, usedMinutes });
    expect(bank("2026-03-07", 30, "2026-03-09", played(120)).minutes).toBe(30);
    expect(bank("2026-03-07", 30, "2026-03-09", played(140))).toEqual({
      minutes: 10,
      resetDay: "2026-03-16",
    });
    expect(bank("2026-03-07", 30, "2026-03-09", played(150))).toEqual({
      minutes: 0,
      resetDay: null,
    });
  });

  it("в выходной сначала тратится заработанное за день", () => {
    const gate = {
      mode: "weekend" as const,
      usedMinutes: 50,
      points: { total: 40 },
    };
    expect(bank("2026-03-07", 30, "2026-03-09", gate).minutes).toBe(20);
  });

  it("получает заработанное сверх лимита, но не больше 30 минут", () => {
    const earned = (total: number) => ({ points: { total } });
    expect(bank("2026-03-04", 0, null, earned(135))).toEqual({
      minutes: 15,
      resetDay: "2026-03-16",
    });
    expect(bank("2026-03-04", 10, "2026-03-16", earned(300)).minutes).toBe(40);
    expect(bank("2026-03-04", 0, null, { ...earned(300), sleep: "failed" }).minutes).toBe(0);
  });

  it("в будни не тратится", () => {
    expect(bank("2026-03-04", 30, "2026-03-16", { usedMinutes: 150 }).minutes).toBe(30);
  });

  it("обнуляется в понедельник после недели без использования", () => {
    const weekend = { mode: "weekend" as const };
    expect(bank("2026-03-08", 30, "2026-03-16", weekend).minutes).toBe(30);
    expect(bank("2026-03-15", 30, "2026-03-16", weekend)).toEqual({ minutes: 0, resetDay: null });
  });
});
