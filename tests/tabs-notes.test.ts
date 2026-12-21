import { describe, expect, it } from "vitest";
import { findCommands, slashAt } from "@/components/today/note-commands";
import { tabPlace } from "@/components/today/task-drag";
import { imageType } from "@/lib/rules/image";
import { noteImages, readNote, writeNote, readInline } from "@/lib/rules/note";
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
    ).toEqual({ order: ["inbox", LIST], show: { inbox: "filled" }, notes: { inbox: "Разобрать" } });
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
      { text: "к " },
      { text: "пятнице", style: "bold" },
      { text: ", " },
      { text: "срочно", style: "italic" },
      { text: " " },
      { text: "нет", style: "strike" },
      { text: " " },
      { text: "npm", style: "code" },
    ]);
  });

  it("умножение и одинокие звёздочки остаются текстом", () => {
    for (const text of ["2*3*4", "5 * 6 * 7", "**", "a ** b ** c", "обычный текст"]) {
      expect(readInline(text)).toEqual([{ text }]);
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
