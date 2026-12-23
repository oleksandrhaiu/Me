import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { plural, readLanguageFrom, t, type Language } from "@/lib/i18n";
import { EN } from "@/lib/i18n/en";
import { UK } from "@/lib/i18n/uk";
import { formatDuration, parseDuration } from "@/lib/rules/duration";

const CYRILLIC = /[а-яё]/i;
/** Здесь русский — не текст экрана: сами переводы, готовые карты, слова для поиска и разбора. */
const SKIP =
  /lib\/i18n\/|rules\/duration\.ts|lib\/games\.ts|note-commands\.ts|rules\/quick-add\.ts|rules\/links\.ts/;

/** Ключи из t(), plural() и pageTitle(), а ещё тексты, которые мимо них. */
function collect() {
  const keys = new Set<string>();
  const loose: string[] = [];
  for (const name of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    const path = join("src", name);
    if (!/\.tsx?$/.test(path)) continue;
    const file = ts.createSourceFile(
      path,
      readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const call = node.expression.getText();
        const key = node.arguments?.[call === "plural" ? 1 : 0];
        if (["t", "plural", "pageTitle"].includes(call) && key && ts.isStringLiteralLike(key)) {
          keys.add(key.text);
          node.arguments!.filter((item) => item !== key).forEach(visit);
          return;
        }
        // Эти сообщения видит только разработчик.
        if (call === "Error" || call.startsWith("console.")) return;
      }
      const text =
        ts.isStringLiteralLike(node) ||
        ts.isJsxText(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddleOrTemplateTail(node)
          ? node.text
          : "";
      if (CYRILLIC.test(text) && !SKIP.test(path)) loose.push(`${path}: ${text.trim()}`);
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return { keys: [...keys], loose };
}

const speak = (language: Language) => readLanguageFrom(() => language);
afterEach(() => readLanguageFrom(() => null));

describe("переводы", () => {
  const { keys, loose } = collect();

  it("все тексты проходят через t()", () => {
    // Название языка в списке всегда на нём самом.
    expect(loose).toEqual([]);
  });

  it.each([
    ["en", EN],
    ["uk", UK],
  ])("%s: есть каждый текст и нет лишних", (_, words) => {
    expect(keys.filter((key) => !(key in words))).toEqual([]);
    expect(Object.keys(words).filter((key) => !keys.includes(key))).toEqual([]);
    const holes = (text: string) => (text.match(/\{\d\}/g) ?? []).sort().join();
    expect(keys.filter((key) => holes(key) !== holes(words[key]))).toEqual([]);
  });

  it("в английском нет кириллицы, в украинском — русских букв", () => {
    expect(Object.values(EN).filter((text) => CYRILLIC.test(text))).toEqual([]);
    expect(Object.values(UK).filter((text) => /[ыэёъ]/i.test(text))).toEqual([]);
  });

  it("подставляют значения и склоняют", () => {
    speak({ locale: "en", words: EN });
    expect(t("Доступно {0}", formatDuration(90))).toBe("1\u00a0h\u00a030\u00a0min available");
    expect([1, 2, 5].map((count) => plural(count, "очко|очка|очков"))).toEqual([
      "1 point",
      "2 points",
      "5 points",
    ]);
    speak({ locale: "uk", words: UK });
    expect([1, 3, 11].map((count) => plural(count, "очко|очка|очков"))).toEqual([
      "1 бал",
      "3 бали",
      "11 балів",
    ]);
  });

  it.each([
    ["en", EN],
    ["uk", UK],
  ] as const)("%s: длительность читается в том же виде, в каком показана", (locale, words) => {
    speak({ locale, words });
    for (const minutes of [15, 60, 95, 240])
      expect(parseDuration(formatDuration(minutes))).toBe(minutes);
  });
});
