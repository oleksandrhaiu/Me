import { describe, expect, it } from "vitest";
import { dueNotifications } from "@/lib/rules/notifications";

const period = (from: string, to: string) => ({
  from: new Date(`2026-03-04T${from}Z`),
  to: new Date(`2026-03-04T${to}Z`),
});
const REMINDERS = {
  tasks: period("15:00:00", "18:00:00"),
  habits: period("18:30:00", "20:30:00"),
};

type Input = Parameters<typeof dueNotifications>[0];

const QUIET: Input = {
  mode: "normal",
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0, capMinutes: 120 },
  sleep: {
    status: "pending",
    bedtimeAt: null,
    wakeAt: null,
    restUntil: null,
    durationMinutes: null,
    goalMinutes: 480,
  },
  nextSleep: {
    kind: "bed",
    opensAt: "2026-03-04T20:30:00Z",
    closesAt: "2026-03-04T22:30:00Z",
    isOpen: false,
  },
  points: { total: 50, focus: 50, tasks: 0, habits: 0, focusMinutes: 50, untimedCapped: false },
  dayDate: "2026-03-04",
  habits: [],
  session: null,
  expiredSession: null,
};

const kinds = (time: string, changes: Partial<Input> = {}) =>
  dueNotifications({ ...QUIET, ...changes }, new Date(`2026-03-04T${time}Z`), REMINDERS).map(
    (item) => item.kind,
  );

describe("уведомления", () => {
  it("молчат, когда сообщать не о чем", () => {
    expect(kinds("13:00:00")).toEqual([]);
  });

  it("отбой: сначала открытие окна, за 30 минут — дедлайн", () => {
    const nextSleep = { ...QUIET.nextSleep, isOpen: true };
    expect(kinds("20:30:00", { nextSleep })).toEqual(["bed_open"]);
    expect(kinds("21:59:00", { nextSleep })).toEqual(["bed_open"]);
    expect(kinds("22:00:00", { nextSleep })).toEqual(["bed_closing"]);
  });

  it("подъём", () => {
    const nextSleep = { ...QUIET.nextSleep, kind: "wake" as const, isOpen: true };
    expect(kinds("04:30:00", { nextSleep })).toEqual(["wake_open"]);
    expect(kinds("04:30:00", { nextSleep, mode: "sick" })).toEqual([]);
  });

  it("лёг под утро — подъёмом не будит, пока не прошло 5 часов", () => {
    const nextSleep = { ...QUIET.nextSleep, kind: "wake" as const, isOpen: true };
    const sleep = { ...QUIET.sleep, bedtimeAt: "2026-03-04T01:00:00Z" };
    expect(kinds("05:59:00", { nextSleep, sleep })).toEqual([]);
    expect(kinds("06:00:00", { nextSleep, sleep })).toEqual(["wake_open"]);
  });

  it("нехватка очков только в часы напоминания", () => {
    const points = { ...QUIET.points, total: 10 };
    expect(kinds("14:59:00", { points })).toEqual([]);
    expect(kinds("15:00:00", { points })).toEqual(["tasks_left"]);
    expect(kinds("18:00:00", { points })).toEqual([]);
  });

  it("неотмеченные привычки вечером", () => {
    const habit = {
      id: "h",
      name: "Вода",
      done: false,
      streak: 0,
      best: 0,
      weekdays: null,
      rest: false,
      link: null,
      past: [],
    };
    expect(kinds("18:30:00", { habits: [habit] })).toEqual(["habits_left"]);
    expect(kinds("18:30:00", { habits: [{ ...habit, done: true }] })).toEqual([]);
    expect(kinds("18:29:00", { habits: [habit] })).toEqual([]);
    expect(kinds("18:30:00", { habits: [{ ...habit, skips: ["2026-03-04"] }] })).toEqual([]);
    // Среда: два раза ещё успеть можно, пять — только если начать сегодня.
    const weekly = (times: number) => ({ habits: [{ ...habit, weekdays: { times } }] });
    expect(kinds("18:30:00", weekly(2))).toEqual([]);
    expect(kinds("18:30:00", weekly(5))).toEqual(["habits_left"]);
  });

  it("открытый шлюз, пока не начали играть", () => {
    const gate = {
      status: "UNLOCKED" as const,
      limitMinutes: 120,
      remainingMinutes: 120,
      capMinutes: 120,
    };
    expect(kinds("13:00:00", { gate })).toEqual(["gate_open"]);
    expect(kinds("13:00:00", { gate: { ...gate, remainingMinutes: 60 } })).toEqual([]);
  });

  it("сессия: за 10 и за 2 минуты и по истечении", () => {
    const session = {
      id: "s",
      startedAt: "2026-03-04T12:00:00Z",
      endsAt: "2026-03-04T14:00:00Z",
      plannedMinutes: 120,
    };
    expect(kinds("13:49:00", { session })).toEqual([]);
    expect(kinds("13:50:00", { session })).toEqual(["session_10"]);
    expect(kinds("13:58:00", { session })).toEqual(["session_2"]);
    const expiredSession = { id: "s", endedAt: "2026-03-04T14:00:00Z" };
    expect(kinds("14:00:30", { expiredSession })).toEqual(["session_end"]);
  });

  it("короткая сессия не предупреждает о 10 минутах сразу на старте", () => {
    const session = {
      id: "s",
      startedAt: "2026-03-04T13:52:00Z",
      endsAt: "2026-03-04T14:00:00Z",
      plannedMinutes: 8,
    };
    expect(kinds("13:52:00", { session })).toEqual([]);
    expect(kinds("13:58:30", { session })).toEqual(["session_2"]);
  });
});
