import { describe, expect, it } from "vitest";
import type { Night, SleepSchedule } from "@/lib/rules/schedule";
import {
  buildPlan,
  clockDiff,
  nightsLeft,
  parseAnswers,
  readPlan,
  realign,
  sleepCoach,
  sleepDebt,
  stepSchedule,
  type SleepAnswers,
} from "@/lib/rules/sleep-plan";

const CLOSE = "04:00";
const ANSWERS: SleepAnswers = {
  age: "adult",
  work: "09:00",
  prepare: 90,
  wake: "07:30",
  weekday: { bed: "00:00", wake: "07:30" },
  free: { bed: "00:30", wake: "09:00" },
  uneven: null,
  latency: 15,
  feel: "fresh",
  troubles: [],
};
const build = (changes: Partial<SleepAnswers> = {}) => buildPlan({ ...ANSWERS, ...changes }, CLOSE);

describe("подбор режима", () => {
  it("спит почти как нужно: цель сразу", () => {
    const plan = build();
    // 435 мин в будни и 495 в выходные: в среднем 452, до четверти часа — 450.
    expect(plan.schedule.goalMinutes).toBe(450);
    expect(plan.final).toEqual({ bed: "23:45", wake: "07:30" });
    expect(plan).toMatchObject({ target: null, nights: 0 });
    expect(plan.schedule.weekend).toEqual({ bed: "00:45", wake: "08:30" });
  });

  it("ложится поздно: идёт шагами, а не за одну ночь", () => {
    const plan = build({
      weekday: { bed: "02:30", wake: "07:30" },
      free: { bed: "03:00", wake: "12:00" },
    });
    expect(plan.final).toEqual({ bed: "00:15", wake: "07:30" });
    expect(plan.schedule.weekday).toEqual({ bed: "02:15", wake: "07:30" });
    expect(plan.nights).toBe(8);
    expect(plan.chronotype).toBe("late");
    expect(plan.jetlag).toBeGreaterThan(120);
  });

  it("не даёт проспать работу и двигает подъём постепенно", () => {
    expect(build({ wake: "09:00" }).final.wake).toBe("07:30");
    const early = build({ wake: "06:00", weekday: { bed: "00:00", wake: "07:30" } });
    expect(early.final.wake).toBe("06:00");
    expect(early.schedule.weekday.wake).toBe("07:15");
  });

  it("без твёрдого времени выходные такие же, как будни", () => {
    const plan = build({ work: null, wake: "10:00" });
    expect(plan.wakeBy).toBeNull();
    expect(plan.schedule.weekend).toEqual(plan.schedule.weekday);
  });

  it("слишком поздний отбой помещает в день, а не отказывает", () => {
    const plan = build({ work: null, wake: "13:00", weekday: { bed: "05:00", wake: "13:00" } });
    expect(plan.schedule.weekday.bed).toBe("03:00");
    expect(plan.schedule.weekend.bed).toBe("03:00");
  });

  it("держится нормы возраста и не верит опечаткам", () => {
    const long = { bed: "21:00", wake: "09:00" };
    expect(build({ age: "senior", weekday: long, free: long }).schedule.goalMinutes).toBe(480);
    expect(build({ age: "teen" }).schedule.goalMinutes).toBe(480);
    expect(() => build({ weekday: { bed: "07:00", wake: "07:30" } })).toThrow(/Проверь/);
  });

  it("сон скачет: твёрдый подъём каждый день, отбой подтягивается", () => {
    const plan = build({ uneven: { from: "23:00", to: "05:00" } });
    expect(plan.schedule.goalMinutes).toBe(480);
    expect(plan.final).toEqual({ bed: "23:15", wake: "07:30" });
    // Середина разброса — 02:00, но с подъёмом в 07:30 это слишком мало сна.
    expect(plan.schedule.weekday).toEqual({ bed: "00:45", wake: "07:30" });
    expect(plan.schedule.weekend).toEqual(plan.schedule.weekday);
    expect(plan).toMatchObject({ nights: 6, chronotype: null, jetlag: 0 });
    expect(build({ uneven: { from: "21:00", to: "23:00" } }).nights).toBe(0);
    expect(() => build({ uneven: { from: "05:00", to: "23:00" } })).toThrow(/Проверь/);
    expect(parseAnswers({ ...ANSWERS, uneven: { from: "23:00", to: "05:00" } }).uneven).toEqual({
      from: "23:00",
      to: "05:00",
    });
  });

  it("читает ответы и план, испорченное отбрасывает", () => {
    expect(parseAnswers(ANSWERS)).toEqual(ANSWERS);
    expect(() => parseAnswers({ ...ANSWERS, wake: "25:00" })).toThrow();
    expect(() => parseAnswers({ ...ANSWERS, age: "toString" })).toThrow();
    expect(readPlan({})).toEqual({ answers: null, target: null });
    expect(readPlan({ answers: ANSWERS, target: { weekday: { bed: "x" } } })).toEqual({
      answers: ANSWERS,
      target: null,
    });
  });
});

const SCHEDULE: SleepSchedule = {
  weekday: { bed: "00:00", wake: "07:30" },
  weekend: { bed: "01:00", wake: "08:30" },
  goalMinutes: 435,
};

describe("шаги к цели", () => {
  it("доходят ровно до цели и кончаются", () => {
    const target = {
      weekday: { bed: "23:20", wake: "07:00" },
      weekend: { bed: "00:20", wake: "08:00" },
    };
    expect(nightsLeft(SCHEDULE, target)).toBe(3);
    let now: ReturnType<typeof stepSchedule> = { schedule: SCHEDULE, target };
    for (let night = 0; night < 3; night += 1) {
      expect(now.target).not.toBeNull();
      now = stepSchedule(now.schedule, target);
    }
    expect(now).toEqual({ schedule: { ...target, goalMinutes: 435 }, target: null });
  });

  it("режим уехал: начинает со своего времени, цель — прежний график", () => {
    const { schedule, target } = realign(SCHEDULE, null, 90, CLOSE);
    expect(schedule.weekday).toEqual({ bed: "01:30", wake: "07:30" });
    expect(schedule.weekend.bed).toBe("02:30");
    expect(target).toEqual({ weekday: SCHEDULE.weekday, weekend: SCHEDULE.weekend });
  });

  it("разница часов считается через полночь", () => {
    expect(clockDiff("00:30", "23:30")).toBe(60);
    expect(clockDiff("23:30", "00:30")).toBe(-60);
  });
});

describe("совет на сегодня", () => {
  // Среда, 4 марта 2026. Киев: UTC+2.
  const today = "2026-03-04";
  const night = (day: string, bed: string, wake: string, minutes: number): Night => ({
    day,
    bed,
    wake,
    minutes,
  });
  const coach = (
    now: string,
    nights: Night[] = [],
    extra: Partial<Parameters<typeof sleepCoach>[0]> = {},
  ) =>
    sleepCoach({
      nights,
      schedule: SCHEDULE,
      target: null,
      answers: null,
      today,
      night: "2026-03-05",
      bedMarked: null,
      now: new Date(now),
      timeZone: "Europe/Kyiv",
      ...extra,
    });
  const iso = (date: Date) => date.toISOString().slice(0, 16);

  it("лёг в 2:30 вместо полуночи: чуть раньше графика и тот же подъём", () => {
    const result = coach("2026-03-04T08:00:00Z", [night(today, "02:30", "07:30", 300)]);
    // Не хватило 150 минут: половина, но не больше часа.
    expect(result).toMatchObject({ kind: "short", early: 60 });
    expect(iso(result.bedAt)).toBe("2026-03-04T21:00");
    expect(iso(result.wakeAt)).toBe("2026-03-05T05:30");
    expect(result.plan.map(({ key }) => key)).toEqual(["coffee", "nap", "dim", "bed", "wake"]);
  });

  it("кто долго засыпает, раньше не ложится и днём не спит", () => {
    const result = coach("2026-03-04T08:00:00Z", [night(today, "02:30", "07:30", 300)], {
      answers: { ...ANSWERS, troubles: ["asleep"] },
    });
    expect(result).toMatchObject({ kind: "short", early: 0 });
    expect(result.plan.map(({ key }) => key)).not.toContain("nap");
  });

  it("сидит в 2:30 ночи: сколько ещё поспит и до скольки доспать", () => {
    const result = coach("2026-03-05T00:30:00Z");
    expect(result).toMatchObject({ kind: "late", sleep: 285 });
    expect(iso(result.sleepIn!)).toBe("2026-03-05T06:15");
    expect(result.plan.map(({ key }) => key)).toEqual(["wake"]);
  });

  it("лёг в 6 утра: спит хотя бы 5 часов, а не до подъёма по графику", () => {
    const bedMarked = new Date("2026-03-05T04:00:00Z");
    const result = coach("2026-03-05T04:01:00Z", [], { bedMarked });
    expect(result).toMatchObject({
      kind: "asleep",
      sleep: 300,
      rescue: { minutes: 75, work: false },
    });
    expect(iso(result.wakeAt)).toBe("2026-03-05T09:15");
    expect(iso(result.sleepIn!)).toBe("2026-03-05T10:15");
    // Ещё не лёг — совет тот же.
    expect(iso(coach("2026-03-05T04:00:00Z").wakeAt)).toBe("2026-03-05T09:15");
    // К работе в 10 с дорогой в полтора часа — подъём в 8:30.
    const work = coach("2026-03-05T04:01:00Z", [], {
      bedMarked,
      answers: { ...ANSWERS, work: "10:00" },
    });
    expect(work).toMatchObject({ sleep: 135, rescue: { work: true } });
    expect(iso(work.wakeAt)).toBe("2026-03-05T06:30");
  });

  it("доспал до полудня: вечером не раньше графика и без дневного сна", () => {
    const result = coach("2026-03-04T10:30:00Z", [night(today, "06:00", "11:15", 315)]);
    expect(result).toMatchObject({ kind: "short", early: 0 });
    expect(result.plan.map(({ key }) => key)).not.toContain("nap");
  });

  it("одна поздняя ночь — не сбитый режим, три — сбитый", () => {
    const late = ["2026-03-04", "2026-03-03", "2026-03-02"].map((day) =>
      night(day, "02:00", "09:30", 450),
    );
    expect(coach("2026-03-04T10:00:00Z", late.slice(0, 1)).kind).toBe("steady");
    expect(coach("2026-03-04T10:00:00Z", late)).toMatchObject({
      kind: "drift",
      drift: 120,
      early: 0,
    });
  });

  it("недосып копится, длинная ночь его гасит", () => {
    const nights = [
      night("2026-03-02", "00:00", "06:00", 360),
      night("2026-03-03", "00:00", "06:00", 360),
    ];
    expect(sleepDebt(nights, 435, 15)).toBe(180);
    expect(sleepDebt([...nights, night(today, "22:30", "08:00", 570)], 435, 15)).toBe(60);
    expect(coach("2026-03-04T10:00:00Z", nights)).toMatchObject({ kind: "debt", early: 45 });
  });

  it("отбой отмечен, ничего нет, идёт к цели", () => {
    expect(
      coach("2026-03-04T22:30:00Z", [], {
        bedMarked: new Date("2026-03-04T22:10:00Z"),
      }).kind,
    ).toBe("asleep");
    expect(coach("2026-03-04T10:00:00Z").kind).toBe("empty");
    expect(coach("2026-03-04T10:00:00Z", [], { target: SCHEDULE }).kind).toBe("step");
  });
});
