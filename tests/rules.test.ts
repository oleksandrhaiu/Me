import { describe, expect, it } from "vitest";
import { evaluateGate, type DayMode, type GateInput } from "@/lib/rules/gate";
import { isOpen, markWindows, nextSleepWindow, sleepStatus, sleepWindow, type SleepKind } from "@/lib/rules/sleep";
import { assertCanAddSlot, assertCanEditSlots, assertNoteForImportant } from "@/lib/rules/tasks";
import { currentDay, dayClosesAt, dayDateAt, zonedInstant } from "@/lib/rules/time";

const TZ = "Europe/Kyiv";
const SETTINGS = {
  weekday_bed_start: "22:30:00",
  weekday_bed_end: "00:30:00",
  weekday_wake_start: "06:30:00",
  weekday_wake_end: "08:30:00",
  weekend_bed_start: "22:30:00",
  weekend_bed_end: "01:30:00",
  weekend_wake_start: "06:30:00",
  weekend_wake_end: "10:30:00",
  weekday_limit_minutes: 120,
  weekend_limit_minutes: 150,
  penalty_enabled: true,
  penalty_limit_minutes: 45,
  sick_day_grants_bank: true,
};

// 2026-03-04 — среда, 2026-03-07 — суббота, 2026-03-09 — понедельник.
const at = (date: string, time: string) => zonedInstant(date, `${time}:00`, TZ);
const iso = (date: string, time: string) => at(date, time).toISOString();

describe("время", () => {
  it("относит время до 04:00 к прошлому дню", () => {
    expect(dayDateAt(at("2026-03-04", "03:59"), TZ, "04:00:00")).toBe("2026-03-03");
    expect(dayDateAt(at("2026-03-04", "04:00"), TZ, "04:00:00")).toBe("2026-03-04");
    expect(dayDateAt(at("2026-03-04", "00:00"), TZ, "04:00:00")).toBe("2026-03-03");
  });

  it("учитывает часовой пояс профиля", () => {
    const now = new Date("2026-03-04T03:00:00Z");
    expect(dayDateAt(now, "Europe/Kyiv", "04:00:00")).toBe("2026-03-04");
    expect(dayDateAt(now, "America/New_York", "04:00:00")).toBe("2026-03-03");
  });

  it("учитывает перевод часов", () => {
    expect(iso("2026-03-28", "22:30")).toBe("2026-03-28T20:30:00.000Z");
    expect(iso("2026-03-29", "06:30")).toBe("2026-03-29T03:30:00.000Z");
    expect(iso("2026-10-25", "06:30")).toBe("2026-10-25T04:30:00.000Z");
  });
});

describe("граница дня", () => {
  it("полночь день не меняет, 04:00 меняет", () => {
    expect(currentDay(at("2026-03-04", "00:30"), TZ, "04:00:00", "2026-03-02")).toBe("2026-03-03");
    expect(currentDay(at("2026-03-04", "04:00"), TZ, "04:00:00", "2026-03-02")).toBe("2026-03-04");
    expect(dayClosesAt("2026-03-03", TZ, "04:00:00")).toEqual(at("2026-03-04", "04:00"));
  });

  it("смена пояса на запад не открывает закрытый день заново", () => {
    const now = at("2026-03-04", "05:00");
    expect(currentDay(now, "Europe/Kyiv", "04:00:00", "2026-03-03")).toBe("2026-03-04");
    expect(currentDay(now, "America/New_York", "04:00:00", "2026-03-03")).toBe("2026-03-04");
  });
});

describe("окна сна", () => {
  const open = (kind: SleepKind, dayDate: string, date: string, time: string) =>
    isOpen(sleepWindow(kind, dayDate, SETTINGS, TZ), at(date, time));

  it("отбой: с 22:30 накануне до 00:30", () => {
    expect(open("bed", "2026-03-04", "2026-03-03", "22:29")).toBe(false);
    expect(open("bed", "2026-03-04", "2026-03-03", "22:30")).toBe(true);
    expect(open("bed", "2026-03-04", "2026-03-04", "00:29")).toBe(true);
    expect(open("bed", "2026-03-04", "2026-03-04", "00:30")).toBe(false);
  });

  it("подъём: с 06:30 до 08:30", () => {
    expect(open("wake", "2026-03-04", "2026-03-04", "06:29")).toBe(false);
    expect(open("wake", "2026-03-04", "2026-03-04", "06:30")).toBe(true);
    expect(open("wake", "2026-03-04", "2026-03-04", "08:30")).toBe(false);
  });

  it("выходные окна действуют в ночь на субботу, но не на понедельник", () => {
    expect(open("bed", "2026-03-07", "2026-03-07", "01:29")).toBe(true);
    expect(open("wake", "2026-03-07", "2026-03-07", "10:29")).toBe(true);
    expect(open("bed", "2026-03-09", "2026-03-09", "01:00")).toBe(false);
    expect(open("wake", "2026-03-09", "2026-03-09", "09:00")).toBe(false);
  });

  it("поддерживает отбой, который начинается после полуночи", () => {
    const late = { ...SETTINGS, weekday_bed_start: "00:15:00", weekday_bed_end: "01:15:00" };
    const window = sleepWindow("bed", "2026-03-04", late, TZ);
    expect(isOpen(window, at("2026-03-04", "00:20"))).toBe(true);
    expect(isOpen(window, at("2026-03-03", "00:20"))).toBe(false);
  });
});

describe("авточекин", () => {
  // Сервер сам решает, что это за отметка, по открытому окну.
  const detect = (dayDate: string, date: string, time: string) => {
    const open = markWindows(null, dayDate, SETTINGS, TZ).find((item) => isOpen(item, at(date, time)));
    return open ? [open.kind, open.dayDate] : null;
  };

  it("вечером отбой следующего дня, утром подъём сегодняшнего", () => {
    expect(detect("2026-03-03", "2026-03-03", "23:00")).toEqual(["bed", "2026-03-04"]);
    expect(detect("2026-03-03", "2026-03-04", "00:10")).toEqual(["bed", "2026-03-04"]);
    expect(detect("2026-03-04", "2026-03-04", "07:00")).toEqual(["wake", "2026-03-04"]);
  });

  it("вне окон ничего не отмечает", () => {
    expect(detect("2026-03-03", "2026-03-03", "22:29")).toBeNull();
    expect(detect("2026-03-03", "2026-03-04", "00:30")).toBeNull();
    expect(detect("2026-03-04", "2026-03-04", "13:00")).toBeNull();
  });
});

describe("статус сна", () => {
  const day = "2026-03-04";
  const bed = iso("2026-03-03", "23:00");
  const wake = iso(day, "07:00");
  const status = (bedtime_at: string | null, wake_at: string | null, time: string) =>
    sleepStatus(day, { day_date: day, bedtime_at, wake_at }, SETTINGS, TZ, at(day, time));

  it("СОН ОК, если обе отметки сделаны", () => {
    expect(status(bed, wake, "07:01")).toBe("ok");
  });

  it("ждёт подъёма, пока окно не закрылось", () => {
    expect(status(bed, null, "08:29")).toBe("pending");
  });

  it("ПРОВАЛЕН, если пропущен подъём", () => {
    expect(status(bed, null, "08:30")).toBe("failed");
  });

  it("ПРОВАЛЕН, если пропущен отбой, даже когда подъём вовремя", () => {
    expect(status(null, wake, "07:01")).toBe("failed");
    expect(status(null, null, "00:30")).toBe("failed");
  });

  it("без записи о сне день провален", () => {
    expect(sleepStatus(day, undefined, SETTINGS, TZ, at(day, "12:00"))).toBe("failed");
  });
});

describe("следующая отметка", () => {
  const day = "2026-03-04";
  const next = (time: string, logs: Parameters<typeof nextSleepWindow>[1] = [], date = day) => {
    const window = nextSleepWindow(day, logs, SETTINGS, TZ, at(date, time));
    return [window.kind, window.dayDate];
  };

  it("утром подъём, днём отбой", () => {
    expect(next("05:00")).toEqual(["wake", "2026-03-04"]);
    expect(next("09:00")).toEqual(["bed", "2026-03-05"]);
  });

  it("после отметки переходит к следующей", () => {
    const woke = { day_date: day, bedtime_at: null, wake_at: iso(day, "07:00") };
    const inBed = { day_date: "2026-03-05", bedtime_at: iso(day, "23:00"), wake_at: null };
    expect(next("07:01", [woke])).toEqual(["bed", "2026-03-05"]);
    expect(next("23:01", [woke, inBed])).toEqual(["wake", "2026-03-05"]);
  });

  it("после пропущенного отбоя ночью показывает подъём", () => {
    expect(next("00:31", [], "2026-03-05")).toEqual(["wake", "2026-03-05"]);
  });
});

describe("слоты фокуса", () => {
  const locksAt = at("2026-03-04", "12:00");

  it("список правится до 12:00", () => {
    expect(() => assertCanEditSlots(at("2026-03-04", "11:59"), locksAt)).not.toThrow();
    expect(() => assertCanEditSlots(at("2026-03-04", "12:00"), locksAt)).toThrow(/зафиксирован/);
  });

  it("пятую задачу добавить нельзя", () => {
    const now = at("2026-03-04", "10:00");
    expect(() => assertCanAddSlot(now, locksAt, 3)).not.toThrow();
    expect(() => assertCanAddSlot(now, locksAt, 4)).toThrow(/Больше 4/);
  });

  it("важная задача закрывается только с заметкой", () => {
    expect(() => assertNoteForImportant(true, true, null)).toThrow(/что сделано/);
    expect(() => assertNoteForImportant(true, true, "Готово")).not.toThrow();
    expect(() => assertNoteForImportant(false, true, null)).not.toThrow();
  });
});

describe("шлюз", () => {
  const gate = (
    sleep: "pending" | "ok" | "failed",
    slotsDone: number,
    slotsTotal: number,
    mode: DayMode = "normal",
    penalty_enabled = true,
    usedMinutes = 0,
    inSession = false,
    extra: Partial<GateInput> = {},
  ) =>
    evaluateGate({
      mode,
      sleep,
      slotsDone,
      slotsTotal,
      usedMinutes,
      inSession,
      grace: null,
      weekendBankMinutes: 0,
      emergencyMinutes: null,
      settings: { ...SETTINGS, penalty_enabled },
      ...extra,
    });

  it("СОН ОК и все слоты закрыты → UNLOCKED", () => {
    expect(gate("ok", 3, 3)).toEqual({ status: "UNLOCKED", limitMinutes: 120, remainingMinutes: 120 });
    expect(gate("ok", 4, 4).status).toBe("UNLOCKED");
  });

  it("незакрытый слот или меньше трёх слотов → LOCKED_TASKS", () => {
    expect(gate("ok", 3, 4)).toEqual({ status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0 });
    expect(gate("ok", 2, 2).status).toBe("LOCKED_TASKS");
    expect(gate("ok", 0, 0).status).toBe("LOCKED_TASKS");
  });

  it("сон ещё не отмечен → LOCKED_SLEEP", () => {
    expect(gate("pending", 3, 3).status).toBe("LOCKED_SLEEP");
  });

  it("сон провален → штрафной сеанс после задач или полный запрет", () => {
    expect(gate("failed", 3, 3)).toEqual({ status: "PENALTY", limitMinutes: 45, remainingMinutes: 45 });
    expect(gate("failed", 2, 3).status).toBe("LOCKED_TASKS");
    expect(gate("failed", 3, 3, "normal", false)).toEqual({ status: "LOCKED_SLEEP", limitMinutes: 0, remainingMinutes: 0 });
  });

  it("в выходной слоты необязательны, лимит свой", () => {
    expect(gate("ok", 0, 0, "weekend")).toEqual({ status: "UNLOCKED", limitMinutes: 150, remainingMinutes: 150 });
    expect(gate("ok", 0, 2, "weekend").status).toBe("UNLOCKED");
  });

  it("сыгранное уменьшает остаток, пустой банк → EXHAUSTED", () => {
    const used = (minutes: number) => gate("ok", 3, 3, "normal", true, minutes);
    expect(used(50)).toEqual({ status: "UNLOCKED", limitMinutes: 120, remainingMinutes: 70 });
    expect(used(120)).toEqual({ status: "EXHAUSTED", limitMinutes: 120, remainingMinutes: 0 });
    expect(gate("failed", 3, 3, "normal", true, 45).status).toBe("EXHAUSTED");
  });

  it("идущая сессия → IN_SESSION, даже если задачу открыли снова", () => {
    expect(gate("ok", 3, 3, "normal", true, 0, true).status).toBe("IN_SESSION");
    expect(gate("ok", 2, 3, "normal", true, 0, true).status).toBe("IN_SESSION");
  });

  const special = (extra: Partial<GateInput>) =>
    gate("ok", 3, 3, "normal", true, 0, false, extra);

  it("больничный → REST с обычным банком или без него", () => {
    const sick = { mode: "sick" as const, sleep: "failed" as const, slotsDone: 0 };
    expect(special(sick)).toEqual({ status: "REST", limitMinutes: 120, remainingMinutes: 120 });
    const settings = { ...SETTINGS, sick_day_grants_bank: false };
    expect(special({ ...sick, settings })).toMatchObject({ status: "REST", limitMinutes: 0 });
    expect(special({ ...sick, usedMinutes: 120 }).status).toBe("EXHAUSTED");
  });

  it("щадящий день прощает сон или один слот, но не то и другое", () => {
    expect(special({ grace: "sleep", sleep: "failed" }).status).toBe("UNLOCKED");
    expect(special({ grace: "sleep", sleep: "pending" }).status).toBe("LOCKED_SLEEP");
    expect(special({ grace: "slots", slotsDone: 2 }).status).toBe("UNLOCKED");
    expect(special({ grace: "slots", slotsDone: 1 }).status).toBe("LOCKED_TASKS");
    expect(special({ grace: "slots", slotsDone: 2, sleep: "failed" }).status).toBe("PENALTY");
    expect(special({ grace: "sleep", slotsDone: 2 }).status).toBe("LOCKED_TASKS");
  });

  it("банк выходного дня прибавляется только в выходной", () => {
    expect(special({ mode: "weekend", weekendBankMinutes: 30 }).limitMinutes).toBe(180);
    expect(special({ weekendBankMinutes: 30 }).limitMinutes).toBe(120);
    expect(
      special({ mode: "weekend", weekendBankMinutes: 30, sleep: "failed" }).limitMinutes,
    ).toBe(45);
  });

  it("экстренная разблокировка открывает запертый шлюз на сокращённый лимит", () => {
    const locked = { slotsDone: 0, emergencyMinutes: 60 };
    expect(special(locked)).toMatchObject({ status: "OVERRIDDEN", limitMinutes: 60 });
    expect(special({ ...locked, usedMinutes: 60 }).status).toBe("EXHAUSTED");
    // Задачи потом закрыты: действует обычный лимит за вычетом сыгранного.
    expect(special({ emergencyMinutes: 60, usedMinutes: 60 })).toEqual({
      status: "UNLOCKED",
      limitMinutes: 120,
      remainingMinutes: 60,
    });
  });
});
