import { describe, expect, it } from "vitest";
import { dailyPlan } from "@/lib/rules/daily-plan";

const task = (title: string, day: string | null, extra = {}) => ({
  title,
  day,
  time: null,
  priority: 0 as const,
  done: false,
  archived: false,
  parentId: null,
  ...extra,
});
const TODAY = "2026-12-23";

describe("план на день", () => {
  it("сначала задачи со временем и важные, потом просроченные", () => {
    const plan = dailyPlan(
      [
        task("Хлеб", TODAY),
        task("Отчёт", TODAY, { priority: 3 }),
        task("Врач", TODAY, { time: "09:00" }),
        task("Счёт", "2026-12-20"),
        task("Без даты", null),
        task("Завтра", "2026-12-24"),
        task("Сделано", TODAY, { done: true }),
        task("Подзадача", TODAY, { parentId: "x" }),
      ],
      TODAY,
    );
    expect(plan?.title).toMatch(/^На сегодня 3 задачи/);
    expect(plan?.body).toBe("• 09:00 Врач\n• Отчёт\n• Хлеб\nПросрочено: 1\n• Счёт");
  });
  it("длинный список сокращает, а без задач молчит", () => {
    const many = Array.from({ length: 6 }, (_, index) => task(`Дело ${index}`, TODAY));
    expect(dailyPlan(many, TODAY)?.body.split("\n").at(-1)).toBe("и ещё 2");
    expect(dailyPlan([task("Без даты", null)], TODAY)).toBeNull();
    expect(dailyPlan([task("Счёт", "2026-12-20")], TODAY)?.title).toBe("На сегодня задач нет");
  });
});
