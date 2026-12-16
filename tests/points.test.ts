import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "@/lib/rules/duration";
import { breakMinutes, focusSeconds, isFocusOver } from "@/lib/rules/focus";
import { countPoints, type Difficulty } from "@/lib/rules/points";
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
  const focus = (taskId: string | null, difficulty: Difficulty | null, minutes: number) => ({
    taskId,
    difficulty,
    seconds: minutes * 60,
  });

  it("сделанное дело даёт очки, но без таймера не больше 30 в день", () => {
    expect(countPoints([task("a", "medium")], [], 0)).toMatchObject({
      total: 10,
      untimedCapped: false,
    });
    const many = ["a", "b", "c", "d", "e"].map((id) => task(id, "medium"));
    expect(countPoints(many, [], 0)).toMatchObject({ total: 30, untimedCapped: true });
    expect(countPoints([task("a", "hard", false)], [], 0).total).toBe(0);
  });

  it("дела с таймером под предел не попадают", () => {
    const tasks = [task("a", "hard"), ...["b", "c", "d", "e"].map((id) => task(id, "medium"))];
    expect(countPoints(tasks, [focus("a", "hard", 30)], 0)).toMatchObject({ focus: 30, tasks: 50 });
    expect(countPoints(tasks, [focus("a", "hard", 29)], 0)).toMatchObject({ focus: 29, tasks: 30 });
  });

  it("время умножается на сложность, даже если дело перенесли на другой день", () => {
    expect(countPoints([], [focus("a", "hard", 60)], 0).focus).toBe(60);
    expect(countPoints([], [focus("a", "medium", 60)], 0).focus).toBe(45);
  });

  it("фокус без дела идёт как лёгкий, привычки ограничены", () => {
    expect(countPoints([], [focus(null, null, 40)], 9)).toMatchObject({
      total: 35,
      focus: 20,
      habits: 15,
      focusMinutes: 40,
    });
  });

  it("секунды разных подходов складываются без потерь", () => {
    const half = { taskId: null, difficulty: null, seconds: 90 };
    expect(countPoints([], [half, half], 0).focusMinutes).toBe(3);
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
