import { describe, expect, it } from "vitest";
import {
  earlierWake,
  laterBed,
  isOpen,
  markWindows,
  nextSleepWindow,
  nightTimes,
  sleepMark,
  sleepStatus,
  sleepWindow,
  type SleepKind,
} from "@/lib/rules/sleep";
import {
  assertCanRate,
  assertHardTask,
  assertParent,
  byPriority,
  readTags,
  readTaskDay,
} from "@/lib/rules/tasks";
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
  minutes_per_point: 1,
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
  it("по умолчанию день меняется в полночь", () => {
    expect(dayDateAt(at("2026-03-04", "23:59"), TZ, "00:00:00")).toBe("2026-03-04");
    expect(dayDateAt(at("2026-03-05", "00:00"), TZ, "00:00:00")).toBe("2026-03-05");
    expect(dayClosesAt("2026-03-04", TZ, "00:00:00")).toEqual(at("2026-03-05", "00:00"));
  });

  it("со своим временем 04:00 полночь день не меняет", () => {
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
    const open = markWindows(null, dayDate, SETTINGS, TZ).find((item) =>
      isOpen(item, at(date, time)),
    );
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

describe("отметка кнопкой", () => {
  const day = "2026-03-04";
  type Logs = Parameters<typeof sleepMark>[2];
  const mark = (kind: SleepKind, time: string, logs: Logs = [], date = day) => {
    const { state, dayDate } = sleepMark(kind, day, logs, SETTINGS, TZ, at(date, time));
    return [state, dayDate];
  };
  const inBed = { day_date: day, bedtime_at: iso("2026-03-03", "23:00"), wake_at: null };
  const woke = { ...inBed, wake_at: iso(day, "07:00") };

  it("вовремя открыта, раньше времени закрыта", () => {
    expect(mark("wake", "07:00", [inBed])).toEqual(["open", day]);
    expect(mark("bed", "15:00", [woke])).toEqual(["closed", "2026-03-05"]);
    expect(mark("bed", "23:00", [woke])).toEqual(["open", "2026-03-05"]);
  });

  it("после окна время ещё можно записать", () => {
    expect(mark("bed", "02:00", [woke], "2026-03-05")).toEqual(["late", "2026-03-05"]);
    expect(mark("wake", "09:30", [inBed])).toEqual(["late", day]);
    expect(mark("wake", "09:30")).toEqual(["closed", "2026-03-05"]);
  });

  it("сделанная отметка видна до следующего отбоя", () => {
    expect(mark("wake", "12:00", [woke])).toEqual(["done", day]);
    const next = { day_date: "2026-03-05", bedtime_at: iso(day, "23:00"), wake_at: null };
    expect(mark("wake", "23:30", [woke, next])).toEqual(["closed", "2026-03-05"]);
  });

  it("поздняя отметка не спасает ночь", () => {
    const late = { ...woke, status: "failed" as const };
    expect(sleepStatus(day, late, SETTINGS, TZ, at(day, "10:00"))).toBe("failed");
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

  it("день сменился в полночь, а отбой этой ночи ещё можно отметить", () => {
    const night = "2026-03-05";
    const after = (logs: Parameters<typeof nextSleepWindow>[1] = []) => {
      const window = nextSleepWindow(night, logs, SETTINGS, TZ, at(night, "00:10"));
      return [window.kind, window.dayDate];
    };
    const inBed = { day_date: night, bedtime_at: iso(day, "23:00"), wake_at: null };
    expect(after()).toEqual(["bed", night]);
    expect(after([inBed])).toEqual(["wake", night]);
  });

  it("после пропущенного отбоя ночью показывает подъём", () => {
    expect(next("00:31", [], "2026-03-05")).toEqual(["wake", "2026-03-05"]);
  });
});

describe("дела", () => {
  it("планируются на сегодня, вперёд или без даты", () => {
    expect(readTaskDay(null, "2026-03-04")).toBeNull();
    expect(readTaskDay("2026-03-04", "2026-03-04")).toBe("2026-03-04");
    expect(readTaskDay("2026-12-31", "2026-03-04")).toBe("2026-12-31");
    expect(readTaskDay("2026-03-03", "2026-03-04")).toBe("2026-03-03");
    expect(() => readTaskDay("2024-03-03", "2026-03-04")).toThrow(/давняя/);
    expect(() => readTaskDay("2036-03-03", "2026-03-04")).toThrow(/далёкая/);
    for (const value of ["2026-02-30", "завтра", 5, undefined]) {
      expect(() => readTaskDay(value, "2026-02-01")).toThrow(/Неверная дата/);
    }
  });

  it("сложных не больше двух в день", () => {
    expect(() => assertHardTask("hard", 1)).not.toThrow();
    expect(() => assertHardTask("hard", 2)).toThrow(/не больше 2/);
    expect(() => assertHardTask("easy", 2)).not.toThrow();
  });

  it("сложность не меняется после начала работы", () => {
    expect(() => assertCanRate(false, 0)).not.toThrow();
    expect(() => assertCanRate(false, 60)).toThrow(/до начала/);
    expect(() => assertCanRate(true, 0)).toThrow(/до начала/);
  });

  it("метки чистятся от решёток и повторов", () => {
    expect(readTags([" #Дом", "дом", "работа", " "])).toEqual(["Дом", "работа"]);
    expect(() => readTags("дом")).toThrow();
    expect(() => readTags(["а".repeat(31)])).toThrow(/не длиннее/);
    expect(() => readTags(Array.from({ length: 11 }, (_, index) => `${index}`))).toThrow(
      /Не больше/,
    );
  });

  it("вложенность подзадач одна", () => {
    const parent = { id: "p", parent_id: null };
    expect(() => assertParent("t", parent, false)).not.toThrow();
    expect(() => assertParent("p", parent, false)).toThrow();
    expect(() => assertParent("t", parent, true)).toThrow();
    expect(() => assertParent("t", { id: "p", parent_id: "x" }, false)).toThrow();
  });

  it("сортируются: закреплённые, потом по приоритету, внутри него по порядку", () => {
    const tasks = [
      { id: "a", priority: 0, pinned: false },
      { id: "b", priority: 3, pinned: false },
      { id: "c", priority: 3, pinned: false },
      { id: "d", priority: 1, pinned: false },
      { id: "e", priority: 0, pinned: true },
    ];
    expect(byPriority(tasks).map((task) => task.id)).toEqual(["e", "b", "c", "d", "a"]);
  });
});

describe("встал раньше, чем отметился", () => {
  const log = (bed: string | null, wake: string) => ({
    day_date: "2026-03-04",
    bedtime_at: bed && at("2026-03-03", bed).toISOString(),
    wake_at: at("2026-03-04", wake).toISOString(),
    status: "failed",
  });

  it("подъём в окне и отбой вовремя — ночь засчитана", () => {
    const fixed = earlierWake(log("23:00", "09:25"), "07:00", SETTINGS, TZ);
    expect(fixed).toMatchObject({ status: "ok", duration: 8 * 60 });
    expect(fixed?.wakeAt).toEqual(at("2026-03-04", "07:00"));
  });

  it("после окна или без отбоя — время записано, ночь нет", () => {
    expect(earlierWake(log("23:00", "09:25"), "08:45", SETTINGS, TZ)?.status).toBe("failed");
    expect(earlierWake(log(null, "09:25"), "07:00", SETTINGS, TZ)).toMatchObject({
      status: "failed",
      duration: null,
    });
  });

  it("только раньше отметки и позже отбоя", () => {
    expect(earlierWake(log("23:00", "09:25"), "09:30", SETTINGS, TZ)).toBeNull();
    expect(earlierWake(log("23:00", "09:25"), "nope", SETTINGS, TZ)).toBeNull();
  });
});

describe("ночь вручную", () => {
  const now = new Date("2026-03-04T10:00:00Z");
  const night = (bed: unknown, wake: unknown) =>
    nightTimes("2026-03-04", bed, wake, "Europe/Kyiv", now);

  it("сама выбирает дату вечера", () => {
    expect(night("23:30", "07:30")).toEqual({
      bedtime: new Date("2026-03-03T21:30:00Z"),
      wake: new Date("2026-03-04T05:30:00Z"),
      duration: 480,
    });
    expect(night("01:00", "09:00").bedtime).toEqual(new Date("2026-03-03T23:00:00Z"));
  });

  it("не берёт будущее, опечатки и пустое", () => {
    expect(() => night("23:30", "12:30")).toThrow("ещё не прошло");
    expect(() => night("11:00", "10:00")).toThrow("16 часов");
    expect(() => night("07:00", "07:00")).toThrow("16 часов");
    expect(() => night("", "07:30")).toThrow();
  });
});

describe("лёг позже, чем отметил", () => {
  const log = {
    day_date: "2026-03-04",
    bedtime_at: at("2026-03-03", "23:00").toISOString(),
    wake_at: null as string | null,
    status: "pending",
  };
  const now = at("2026-03-04", "01:00");

  it("переносит отбой на позже, хоть бы и за полночь", () => {
    expect(laterBed(log, "00:10", TZ, now)).toEqual({
      bedtime: at("2026-03-04", "00:10"),
      markedAt: log.bedtime_at,
      duration: null,
    });
    const slept = { ...log, wake_at: at("2026-03-04", "07:10").toISOString() };
    expect(laterBed(slept, "00:10", TZ, at("2026-03-04", "09:00"))?.duration).toBe(420);
  });

  it("не раньше отметки, не в будущее и не позже подъёма", () => {
    expect(laterBed(log, "22:30", TZ, now)).toBeNull();
    expect(laterBed(log, "01:30", TZ, now)).toBeNull();
    expect(laterBed(log, "nope", TZ, now)).toBeNull();
    const slept = { ...log, wake_at: at("2026-03-04", "07:00").toISOString() };
    expect(laterBed(slept, "08:00", TZ, at("2026-03-04", "09:00"))).toBeNull();
  });

  it("вовремя ли лёг, решает первая отметка: её помнят и при второй правке", () => {
    const moved = {
      ...log,
      bedtime_at: at("2026-03-04", "02:00").toISOString(),
      bed_marked_at: log.bedtime_at,
      wake_at: at("2026-03-04", "09:25").toISOString(),
      status: "failed",
    };
    expect(earlierWake(moved, "07:00", SETTINGS, TZ)).toMatchObject({
      status: "ok",
      duration: 300,
    });
    expect(laterBed(moved, "00:30", TZ, at("2026-03-04", "10:00"))).toMatchObject({
      bedtime: at("2026-03-04", "00:30"),
      markedAt: log.bedtime_at,
    });
  });
});
