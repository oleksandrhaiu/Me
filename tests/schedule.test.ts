import { describe, expect, it } from "vitest";
import {
  averageNight,
  nightsAdvice,
  parseSchedule,
  readSchedule,
  recommendSleep,
  scheduleGap,
  scheduleSettings,
  shiftBed,
  type Night,
  type SleepAnswers,
} from "@/lib/rules/schedule";

const ANSWERS: SleepAnswers = {
  age: "adult",
  wake: "07:30",
  usual: 450,
  free: 480,
  morning: "fresh",
};

describe("подбор сна", () => {
  it("близко к привычному: сразу ставит цель и запас на засыпание", () => {
    const { schedule, targetBed } = recommendSleep(ANSWERS);
    expect(schedule).toEqual({
      weekday: { bed: "23:30", wake: "07:30" },
      weekend: { bed: "00:30", wake: "08:30" },
      goalMinutes: 465,
    });
    expect(targetBed).toBe("23:30");
  });

  it("большой недосып сокращает постепенно, а не за одну ночь", () => {
    const { schedule, targetBed } = recommendSleep({ ...ANSWERS, usual: 300, free: 600, morning: "tired" });
    expect(schedule.goalMinutes).toBe(420);
    expect(targetBed).toBe("00:15");
    expect(schedule.weekday.bed).toBe("01:45");
    expect(scheduleGap(schedule)).toBe(90);
    const next = shiftBed(schedule);
    expect(next.weekday.bed).toBe("01:30");
    expect(next.weekday.wake).toBe("07:30");
    expect(scheduleGap(next)).toBe(75);
  });

  it("не выходит за норму возраста", () => {
    const goal = (changes: Partial<SleepAnswers>) =>
      recommendSleep({ ...ANSWERS, ...changes }).schedule.goalMinutes;
    expect(goal({ age: "teen", usual: 360, free: 360 })).toBe(480);
    expect(goal({ age: "senior", usual: 600, free: 600 })).toBe(480);
    expect(goal({ age: "adult", usual: 600, free: 600 })).toBe(540);
  });
});

describe("график сна", () => {
  it("превращается в окна отметок и обратно, в том числе через полночь", () => {
    const { schedule } = recommendSleep(ANSWERS);
    const settings = scheduleSettings(schedule);
    expect(settings).toMatchObject({
      weekday_bed_start: "22:30",
      weekday_bed_end: "00:30",
      weekend_bed_start: "23:30",
      weekend_bed_end: "01:30",
    });
    expect(readSchedule(settings)).toEqual(schedule);
  });

  it("проверяет данные", () => {
    const { schedule } = recommendSleep(ANSWERS);
    expect(parseSchedule({ ...schedule })).toEqual(schedule);
    expect(() => parseSchedule({ ...schedule, weekend: null })).toThrow(/время отбоя/);
    expect(() => parseSchedule({ ...schedule, weekday: { bed: "25:00", wake: "07:00" } })).toThrow();
    expect(() => parseSchedule({ ...schedule, goalMinutes: 60 })).toThrow(/Цель сна/);
  });
});

describe("подсказка по ночам", () => {
  const night = (bed: string, minutes: number): Night => ({
    day: "2026-03-04",
    bed,
    wake: "07:00",
    minutes,
  });

  it("выбирает самое заметное", () => {
    expect(nightsAdvice([night("23:00", 480)], 450)).toMatch(/после 3/);
    expect(nightsAdvice([night("01:00", 360), night("01:00", 360), night("01:00", 360)], 450)).toMatch(
      /не хватает/,
    );
    expect(nightsAdvice([night("22:30", 480), night("00:30", 450), night("23:00", 480)], 450)).toMatch(
      /скачет/,
    );
    expect(nightsAdvice([night("23:40", 460), night("00:10", 450), night("23:50", 470)], 450)).toMatch(
      /ровный/,
    );
  });
});

describe("обычная ночь", () => {
  it("считает среднее через полночь и пропускает неполные ночи", () => {
    const night = (bed: string | null, wake: string | null, minutes: number | null): Night => ({
      day: "2026-03-04",
      bed,
      wake,
      minutes,
    });
    expect(averageNight([night("23:00", null, null)])).toBeNull();
    expect(
      averageNight([night("23:00", "07:00", 480), night("01:00", "08:00", 420), night("02:00", null, null)]),
    ).toEqual({ minutes: 450, bed: "00:00", wake: "07:30" });
  });
});
