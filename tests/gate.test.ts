import { describe, expect, it } from "vitest";
import { evaluateGate, type GateInput } from "@/lib/rules/gate";

const SETTINGS = {
  minutes_per_point: 1,
  weekday_limit_minutes: 120,
  weekend_limit_minutes: 120,
  penalty_enabled: true,
  penalty_limit_minutes: 45,
  sick_day_grants_bank: true,
};

const gate = (changes: Partial<GateInput> = {}) =>
  evaluateGate({
    mode: "normal",
    grace: null,
    sleep: "ok",
    points: { total: 60 },
    usedMinutes: 0,
    inSession: false,
    weekendBankMinutes: 30,
    emergencyMinutes: null,
    settings: SETTINGS,
    ...changes,
  });
const points = (total: number) => ({ points: { total } });

describe("игровое время", () => {
  it("равно заработанному, но не больше лимита", () => {
    expect(gate()).toEqual({
      status: "UNLOCKED",
      limitMinutes: 60,
      remainingMinutes: 60,
      capMinutes: 120,
    });
    expect(gate(points(500)).limitMinutes).toBe(120);
  });

  it("курс умножает минуты, но не цель дня и не лимит", () => {
    const settings = { ...SETTINGS, minutes_per_point: 3 };
    expect(gate({ settings, ...points(30) }).limitMinutes).toBe(90);
    expect(gate({ settings, ...points(60) }).limitMinutes).toBe(120);
    expect(gate({ settings, ...points(20) }).status).toBe("LOCKED_TASKS");
  });

  it("открывается с 30 очков", () => {
    expect(gate(points(29)).status).toBe("LOCKED_TASKS");
    expect(gate(points(30)).status).toBe("UNLOCKED");
    expect(gate({ ...points(15), grace: "slots" }).limitMinutes).toBe(15);
  });

  it("сон обязателен, после срыва лимит меньше", () => {
    expect(gate({ sleep: "pending" }).status).toBe("LOCKED_SLEEP");
    expect(gate({ sleep: "failed" })).toMatchObject({ status: "PENALTY", limitMinutes: 45 });
    expect(gate({ sleep: "failed", ...points(32) }).limitMinutes).toBe(32);
    expect(gate({ sleep: "failed", grace: "sleep" })).toMatchObject({ status: "UNLOCKED" });
    const strict = { ...SETTINGS, penalty_enabled: false };
    expect(gate({ sleep: "failed", settings: strict }).status).toBe("LOCKED_SLEEP");
  });

  it("в выходной бездействие ничего не даёт, кроме накопленного банка", () => {
    const idle = { mode: "weekend" as const, ...points(0) };
    expect(gate({ ...idle, weekendBankMinutes: 0 }).status).toBe("LOCKED_TASKS");
    expect(gate(idle).limitMinutes).toBe(30);
    expect(gate({ ...idle, ...points(45) }).limitMinutes).toBe(75);
    expect(gate({ mode: "weekend" }).limitMinutes).toBe(90);
    expect(gate({ mode: "weekend", sleep: "failed" }).limitMinutes).toBe(45);
  });

  it("сыгранное вычитается, а новые очки открывают ещё", () => {
    expect(gate({ usedMinutes: 20 }).remainingMinutes).toBe(40);
    expect(gate({ usedMinutes: 60 }).status).toBe("EXHAUSTED");
    expect(gate({ usedMinutes: 60, ...points(75) })).toMatchObject({
      status: "UNLOCKED",
      remainingMinutes: 15,
    });
  });

  it("начатая сессия не обрывается", () => {
    expect(gate({ inSession: true, ...points(0) }).status).toBe("IN_SESSION");
  });

  it("на больничном время короткое или его нет", () => {
    expect(gate({ mode: "sick" })).toMatchObject({ status: "REST", limitMinutes: 45 });
    const noGames = { ...SETTINGS, sick_day_grants_bank: false };
    expect(gate({ mode: "sick", settings: noGames })).toMatchObject({
      status: "REST",
      limitMinutes: 0,
    });
  });

  it("экстренная разблокировка действует, только пока закрыто", () => {
    expect(gate({ emergencyMinutes: 60, ...points(0) })).toMatchObject({
      status: "OVERRIDDEN",
      limitMinutes: 60,
    });
    expect(gate({ emergencyMinutes: 60 }).status).toBe("UNLOCKED");
  });
});
