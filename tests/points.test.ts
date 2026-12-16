import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "@/lib/rules/duration";
import { breakMinutes, focusSeconds, isFocusOver } from "@/lib/rules/focus";
import { countPoints, type Difficulty } from "@/lib/rules/points";
import { assertHardTask } from "@/lib/rules/tasks";
import { reviewWeek, weekAdvice } from "@/lib/rules/week";

describe("длительность", () => {
  it.each([
    ["90мин", 90],
    ["90", 90],
    ["1,5ч", 90],
    ["1.5", 90],
    ["2", 120],
    ["1ч 30м", 90],
    ["1ч30", 90],
    ["1:30", 90],
    ["30 м", 30],
    ["2 часа", 120],
  ])("понимает «%s»", (text, minutes) => expect(parseDuration(text)).toBe(minutes));

  it.each(["", "час", "-5", "полтора", "1:75"])("не угадывает «%s»", (text) =>
    expect(parseDuration(text)).toBeNull(),
  );

  it("показывает коротко", () => {
    expect([30, 60, 90, 0].map(formatDuration)).toEqual(["30м", "1ч", "1ч30м", "0м"]);
  });
});

describe("очки", () => {
  const task = (id: string, difficulty: Difficulty, done = true) => ({ id, difficulty, done });
  const focus = (taskId: string | null, minutes: number) => ({ taskId, seconds: minutes * 60 });

  it("галочки без работы не дают ничего", () => {
    const tasks = [task("a", "hard"), task("b", "hard"), task("c", "medium")];
    expect(countPoints(tasks, [], 0).total).toBe(0);
  });

  it("время умножается на сложность, завершение добавляет бонус", () => {
    expect(countPoints([task("a", "hard")], [focus("a", 60)], 0)).toMatchObject({
      focus: 60,
      tasks: 20,
      total: 80,
    });
    expect(countPoints([task("a", "medium", false)], [focus("a", 60)], 0).total).toBe(45);
    expect(countPoints([task("a", "hard")], [focus("a", 29)], 0).tasks).toBe(0);
  });

  it("фокус без задачи идёт как лёгкий, привычки ограничены", () => {
    expect(countPoints([], [focus(null, 40)], 9)).toEqual({
      total: 35,
      focus: 20,
      tasks: 0,
      habits: 15,
      focusMinutes: 40,
    });
  });

  it("секунды разных подходов складываются без потерь", () => {
    const half = { taskId: null, seconds: 90 };
    expect(countPoints([], [half, half], 0).focusMinutes).toBe(3);
  });

  it("сложных дел не больше двух, и каждому нужен план", () => {
    expect(() => assertHardTask("hard", "Разобью", 1)).not.toThrow();
    expect(() => assertHardTask("hard", "Разобью", 2)).toThrow(/не больше 2/);
    expect(() => assertHardTask("hard", null, 0)).toThrow(/застрянешь/);
    expect(() => assertHardTask("easy", null, 2)).not.toThrow();
  });
});

describe("таймер фокуса", () => {
  const at = (time: string) => Date.parse(`2026-03-04T${time}Z`);
  const timer = { plannedMinutes: 25, resumedAt: "2026-03-04T10:00:00Z", activeSeconds: 300 };

  it("не считает паузы и не выходит за план", () => {
    expect(focusSeconds(timer, at("10:05:00"))).toBe(600);
    expect(focusSeconds({ ...timer, resumedAt: null }, at("12:00:00"))).toBe(300);
    expect(focusSeconds(timer, at("12:00:00"))).toBe(1500);
    expect(isFocusOver(timer, at("10:19:59"))).toBe(false);
    expect(isFocusOver(timer, at("10:20:00"))).toBe(true);
  });

  it("забытый секундомер останавливается через три часа", () => {
    expect(focusSeconds({ ...timer, plannedMinutes: null }, at("23:00:00"))).toBe(180 * 60);
  });

  it("каждый четвёртый перерыв длинный", () => {
    expect([1, 3, 4, 8].map(breakMinutes)).toEqual([5, 5, 15, 15]);
  });
});

describe("итоги недели", () => {
  const game = (day: string, motive: string, stoppedInTime: boolean | null = true) => ({
    day,
    minutes: 60,
    game: "Dota 2",
    motive,
    stoppedInTime,
  });

  it("сравнивают недели и подсказывают по мотивам", () => {
    const week = reviewWeek(
      {
        focus: [
          { day: "2026-03-01", seconds: 600 },
          { day: "2026-03-02", seconds: 3600 },
        ],
        games: [
          game("2026-02-20", "fun"),
          game("2026-02-28", "fun"),
          game("2026-03-02", "escape"),
          game("2026-03-03", "escape", false),
          game("2026-03-04", "rest", null),
        ],
        urges: [{ day: "2026-03-03", resisted: true }],
        tasks: [{ day: "2026-03-03", difficulty: "hard", felt: "easy" }],
      },
      "2026-03-04",
    );
    expect(week).toMatchObject({
      focusMinutes: 60,
      focusBefore: 10,
      playedMinutes: 180,
      playedBefore: 60,
      motives: [
        { motive: "escape", count: 2 },
        { motive: "rest", count: 1 },
      ],
      urges: { total: 1, resisted: 1 },
      stops: { total: 2, inTime: 1 },
      overrated: 1,
    });
    expect(weekAdvice(week)[0]).toMatch(/уйти от проблем/);
  });
});
