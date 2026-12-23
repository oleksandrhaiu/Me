import { afterEach, describe, expect, it } from "vitest";
import { guideExample, guideLists, quickGuide } from "@/components/today/quick-guide";
import { LOCALES, readLanguageFrom } from "@/lib/i18n";
import { EN } from "@/lib/i18n/en";
import { UK } from "@/lib/i18n/uk";
import { parseQuick } from "@/lib/rules/quick-add";

const WORDS = { en: EN, uk: UK, ru: {} };
afterEach(() => readLanguageFrom(() => null));

describe.each(LOCALES)("гайд по быстрому вводу: %s", (locale) => {
  it("каждый пример узнаётся", () => {
    readLanguageFrom(() => ({ locale, words: WORDS[locale] }));
    const kinds = (text: string) =>
      parseQuick(text, {
        today: "2026-12-23",
        now: "12:00",
        lists: guideLists(),
        points: true,
      }).marks.map(({ kind }) => kind);
    const missed = quickGuide(true).flatMap(({ kind, examples }) =>
      examples.filter((text) => !kinds(text).includes(kind)),
    );
    expect(missed).toEqual([]);
    expect(new Set(kinds(guideExample()))).toEqual(new Set(["list", "day", "time", "priority"]));
  });
});
