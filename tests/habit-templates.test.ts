import { afterEach, expect, it } from "vitest";
import { templateGroups } from "@/components/habits/habit-templates";
import { LOCALES, readLanguageFrom } from "@/lib/i18n";
import { EN } from "@/lib/i18n/en";
import { UK } from "@/lib/i18n/uk";
import { isEmoji } from "@/lib/rules/emoji";
import { readSchedule } from "@/lib/rules/habit-days";
import { isGoal, MAX_UNIT } from "@/lib/rules/habit-goal";
import { isPart } from "@/lib/rules/habit-part";
import { isListColor } from "@/lib/rules/list-color";

const WORDS = { en: EN, uk: UK, ru: {} };
afterEach(() => readLanguageFrom(() => null));

it.each(LOCALES)("%s: каждый шаблон сервер примет как есть, названия не повторяются", (locale) => {
  readLanguageFrom(() => ({ locale, words: WORDS[locale] }));
  const all = templateGroups().flatMap(({ items }) => items);
  expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
  expect(new Set(all.map(({ emoji }) => emoji)).size).toBe(all.length);
  for (const { name, emoji, color, part, goal, unit, step = 1, weekdays = null } of all) {
    expect(name.length, name).toBeLessThanOrEqual(60);
    expect(isEmoji(emoji), name).toBe(true);
    expect(isListColor(color), name).toBe(true);
    expect(part === undefined || isPart(part), name).toBe(true);
    expect(readSchedule(weekdays), name).toEqual(weekdays);
    if (goal) {
      expect(isGoal(goal) && isGoal(step) && step <= goal, name).toBe(true);
      expect(unit!.length, name).toBeLessThanOrEqual(MAX_UNIT);
    }
  }
});
