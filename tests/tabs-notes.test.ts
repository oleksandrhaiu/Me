import { describe, expect, it } from "vitest";
import { findCommands, slashAt } from "@/components/today/note-commands";
import { tabPlace } from "@/components/today/task-drag";
import { imageType } from "@/lib/rules/image";
import {
  noteImages,
  readNote,
  writeNote,
  joinInline,
  plainText,
  readInline,
  readLink,
  sliceInline,
  writeInline,
} from "@/lib/rules/note";
import { EMPTY_SIDEBAR, inOrder, moveTab, parseSidebar, readSidebar } from "@/lib/rules/sidebar";

const LIST = "list:00000000-0000-4000-8000-000000000001";
const FOLDER = "folder:00000000-0000-4000-8000-000000000002";

describe("вкладки", () => {
  it("лишнее отбрасывается, «Сегодня» скрыть нельзя", () => {
    expect(
      readSidebar({
        order: ["inbox", "inbox", "чужое", 5, LIST],
        show: { today: "never", inbox: "filled", done: "иногда" },
        notes: { inbox: "  Разобрать  ", archive: " " },
      }),
    ).toEqual({
      order: ["inbox", LIST],
      show: { inbox: "filled" },
      notes: { inbox: "Разобрать" },
      nav: [],
    });
    expect(readSidebar({})).toEqual(EMPTY_SIDEBAR);
    expect(readSidebar(null)).toEqual(EMPTY_SIDEBAR);
    expect(() => parseSidebar({ order: "inbox" })).toThrow();
  });

  it("новые вкладки встают в конец", () => {
    expect(inOrder(["a", "b", "c", "d"], (key) => key, ["c", "a"])).toEqual(["c", "a", "b", "d"]);
  });

  it("перестановка", () => {
    expect(moveTab(["a", "b", "c"], "a", "c", true)).toEqual(["b", "c", "a"]);
    expect(moveTab(["a", "b", "c"], "c", "a", false)).toEqual(["c", "a", "b"]);
    expect(moveTab(["a", "b"], "a", "нет", true)).toEqual(["a", "b"]);
  });

  it("список можно положить в папку, а «Входящие» нельзя", () => {
    expect(tabPlace(LIST, { key: FOLDER, ratio: 0.5 })).toBe("into");
    expect(tabPlace(LIST, { key: FOLDER, ratio: 0.1 })).toBe("before");
    expect(tabPlace(FOLDER, { key: LIST, ratio: 0.9 })).toBe("after");
    expect(tabPlace("inbox", { key: FOLDER, ratio: 0.5 })).toBeNull();
    expect(tabPlace("inbox", { key: "today", ratio: 0.2 })).toBe("before");
  });
});

describe("заметки", () => {
  const image = "00000000-0000-4000-8000-00000000000a";
  const note = [
    "# План",
    "Обычная строка",
    "",
    "- раз",
    "1. первый",
    "2. второй",
    "- [x] сделано",
    "- [ ] нет",
    "> цитата",
    "---",
    `![](image:${image})`,
    "###### мелко",
  ].join("\n");

  it("читается и записывается без потерь", () => {
    expect(writeNote(readNote(note))).toBe(note);
    expect(readNote(note).map(({ type }) => type)).toEqual([
      "h1",
      "text",
      "text",
      "bullet",
      "number",
      "number",
      "check",
      "check",
      "quote",
      "line",
      "image",
      "h6",
    ]);
  });

  it("старая заметка остаётся текстом", () => {
    expect(writeNote(readNote("купить хлеб\nи #молоко"))).toBe("купить хлеб\nи #молоко");
  });

  it("находит картинки", () => {
    expect(noteImages(note)).toEqual([image]);
  });
});

describe("разметка внутри строки", () => {
  it("узнаёт жирный, курсив, зачёркнутый и код", () => {
    expect(readInline("к **пятнице**, *срочно* ~~нет~~ `npm`")).toEqual([
      { text: "к ", styles: [] },
      { text: "пятнице", styles: ["bold"] },
      { text: ", ", styles: [] },
      { text: "срочно", styles: ["italic"] },
      { text: " ", styles: [] },
      { text: "нет", styles: ["strike"] },
      { text: " ", styles: [] },
      { text: "npm", styles: ["code"] },
    ]);
  });

  it("умножение и одинокие звёздочки остаются текстом", () => {
    for (const text of ["2*3*4", "5 * 6 * 7", "**", "a ** b ** c", "**x*", "обычный текст"]) {
      expect(readInline(text)).toEqual([{ text, styles: [] }]);
    }
  });

  it("туда и обратно, в том числе жирный курсив и часть слова", () => {
    for (const text of ["***оба***", "**a *b***", "не*вероят*но", "~~**x**~~ y", "**a** `b`"]) {
      const runs = readInline(text);
      expect(readInline(writeInline(runs))).toEqual(
        runs.map((run) => ({ ...run, styles: expect.arrayContaining(run.styles) })),
      );
    }
    expect(plainText("***оба***")).toBe("оба");
  });

  it("соседние куски не слипаются, склейка строк сохраняет вид", () => {
    const runs = [
      { text: "а", styles: ["bold" as const] },
      { text: "б", styles: ["italic" as const] },
      { text: "5", styles: [] },
    ];
    expect(readInline(writeInline(runs))).toEqual(runs);
    expect(plainText(writeInline(runs))).toBe("аб5");
    expect(joinInline("x **жир**", "**ный** y")).toBe("x **жирный** y");
    expect(joinInline("2*3", "*4")).toBe("2*3*4");
  });

  it("пробелы по краям выделения остаются снаружи знаков", () => {
    expect(
      writeInline([
        { text: "a", styles: [] },
        { text: " b ", styles: ["bold"] },
      ]),
    ).toBe("a **b** ");
  });

  it("режет по видимым знакам и сохраняет вид", () => {
    expect(sliceInline("ab **cdef** g", 0, 5)).toBe("ab **cd**");
    expect(sliceInline("ab **cdef** g", 5)).toBe("**ef** g");
  });
});

describe("ссылка в заметке", () => {
  const href = "https://site.com/a_b";

  it("читается, пишется обратно и держит вид букв внутри", () => {
    for (const text of [
      `см. [план](${href}) тут`,
      `[**жирный** текст](${href})`,
      `[a](${href})[b](https://b.com/)`,
      `**x** [y [z]](${href})`,
      "[почта](mailto:a@b.co)",
    ]) {
      expect(writeInline(readInline(text))).toBe(text);
    }
    expect(plainText(`см. [план](${href}) тут`)).toBe("см. план тут");
    expect(readInline(`**a [b](${href})**`).some((run) => run.href === href)).toBe(true);
  });

  it("режется и склеивается", () => {
    const text = `[абвг](${href})`;
    expect(sliceInline(text, 0, 2)).toBe(`[аб](${href})`);
    expect(joinInline(sliceInline(text, 0, 2), sliceInline(text, 2))).toBe(text);
  });

  it("опасные адреса и обычные скобки остаются текстом", () => {
    for (const text of [
      "[x](javascript:alert(1))",
      "[x](/tasks)",
      "[ ](https://a.com)",
      "a[1](2)",
    ]) {
      expect(readInline(text)).toEqual([{ text, styles: [] }]);
    }
    expect(writeInline([{ text: "x", styles: [], href: "javascript:alert(1)" }])).toBe("x");
  });

  it("адрес дополняется, а не адрес отбрасывается", () => {
    expect(readLink(" site.com/x ")).toBe("https://site.com/x");
    expect(readLink("localhost:3000/a")).toBe("https://localhost:3000/a");
    expect(readLink("me@site.com")).toBe("mailto:me@site.com");
    expect(readLink("https://en.wikipedia.org/wiki/Glory_(optics)")).toBe(
      "https://en.wikipedia.org/wiki/Glory_%28optics%29",
    );
    for (const value of [
      "",
      "привет",
      "два слова.com",
      "javascript:alert(1)",
      "data:text/html,x",
    ]) {
      expect(readLink(value)).toBeNull();
    }
  });
});

describe("команды в заметке", () => {
  const types = (query: string) => findCommands(query).map(({ type }) => type);

  it("«/» видно в начале строки и после пробела, но не внутри слова", () => {
    expect(slashAt("/h1", 3)).toEqual({ start: 0, end: 3, query: "h1" });
    expect(slashAt("План /h2 дальше", 8)).toEqual({ start: 5, end: 8, query: "h2" });
    expect(slashAt("и/или", 5)).toBeNull();
    expect(slashAt("/h1 текст", 9)).toBeNull();
    expect(slashAt("https://me", 10)).toBeNull();
  });

  it("ищет по имени, по-русски и в русской раскладке", () => {
    expect(types("h1")).toEqual(["h1"]);
    expect(types("Р1")).toEqual(["h1"]);
    expect(types("заг")).toEqual(["h1", "h2", "h3", "h4", "h5", "h6"]);
    expect(types("цит")).toEqual(["quote"]);
    expect(types("нет такого")).toEqual([]);
  });

  it("без запроса редкие заголовки не показывает", () => {
    expect(types("")).toContain("h3");
    expect(types("")).not.toContain("h4");
  });
});

it("тип картинки определяется по содержимому", () => {
  expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(() => imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toThrow();
});

it("порядок меню и скрытые группы читаются, чужое отбрасывается", () => {
  const sidebar = readSidebar({
    order: [],
    show: { "group:tags": "never", "group:other": "never" },
    notes: {},
    nav: ["sleep", "tasks", "sleep", "admin"],
  });
  expect(sidebar.show).toEqual({ "group:tags": "never" });
  expect(sidebar.nav).toEqual(["sleep", "tasks"]);
});
