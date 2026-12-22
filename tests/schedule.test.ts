import { describe, expect, it } from "vitest";
import {
  averageNight,
  parseSchedule,
  readSchedule,
  scheduleSettings,
  type Night,
  type SleepSchedule,
} from "@/lib/rules/schedule";

const SCHEDULE: SleepSchedule = {
  weekday: { bed: "23:30", wake: "07:30" },
  weekend: { bed: "00:30", wake: "08:30" },
  goalMinutes: 465,
};

describe("график сна", () => {
  it("превращается в окна отметок и обратно, в том числе через полночь", () => {
    const schedule = SCHEDULE;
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
    const schedule = SCHEDULE;
    expect(parseSchedule({ ...schedule })).toEqual(schedule);
    expect(() => parseSchedule({ ...schedule, weekend: null })).toThrow(/время отбоя/);
    expect(() => parseSchedule({ ...schedule, weekday: { bed: "25:00", wake: "07:00" } })).toThrow();
    expect(() => parseSchedule({ ...schedule, goalMinutes: 60 })).toThrow(/Цель сна/);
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
