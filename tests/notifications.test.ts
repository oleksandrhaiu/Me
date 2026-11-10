import { describe, expect, it } from "vitest";
import { dueNotifications } from "@/lib/rules/notifications";

const REMINDER = { from: new Date("2026-03-04T15:00:00Z"), to: new Date("2026-03-04T18:00:00Z") };

type Input = Parameters<typeof dueNotifications>[0];

const QUIET: Input = {
  mode: "normal",
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0 },
  nextSleep: {
    kind: "bed",
    opensAt: "2026-03-04T20:30:00Z",
    closesAt: "2026-03-04T22:30:00Z",
    isOpen: false,
  },
  tasks: { items: [], locksAt: "2026-03-04T10:00:00Z", canEdit: false },
  session: null,
  expiredSession: null,
};

const task = (done: boolean) => ({
  id: "t",
  title: "Задача",
  isImportant: false,
  done,
  note: null,
  carryCount: 0,
  keepReason: null,
  needsDecision: false,
});

const kinds = (time: string, changes: Partial<Input> = {}) =>
  dueNotifications({ ...QUIET, ...changes }, new Date(`2026-03-04T${time}Z`), REMINDER).map(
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
  });

  it("незакрытые задачи только в часы напоминания", () => {
    const tasks = { ...QUIET.tasks, items: [task(true), task(false)] };
    expect(kinds("14:59:00", { tasks })).toEqual([]);
    expect(kinds("15:00:00", { tasks })).toEqual(["tasks_left"]);
    expect(kinds("18:00:00", { tasks })).toEqual([]);
  });

  it("открытый шлюз, пока не начали играть", () => {
    const gate = { status: "UNLOCKED" as const, limitMinutes: 120, remainingMinutes: 120 };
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
