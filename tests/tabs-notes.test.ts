import { describe, expect, it } from "vitest";
import { tabPlace } from "@/components/today/task-drag";
import { imageType } from "@/lib/rules/image";
import { noteImages, notePreview, readNote, writeNote } from "@/lib/rules/note";
import { EMPTY_SIDEBAR, inOrder, moveTab, parseSidebar, readSidebar } from "@/lib/rules/sidebar";
import { layOut, selectSpan, spanAt } from "@/lib/rules/timeline";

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
      "h1", "text", "text", "bullet", "number", "number", "check", "check", "quote", "line", "image", "h6",
    ]);
  });

  it("старая заметка остаётся текстом", () => {
    expect(writeNote(readNote("купить хлеб\nи #молоко"))).toBe("купить хлеб\nи #молоко");
  });

  it("в списке дел видна без разметки", () => {
    expect(notePreview(note)).toBe(
      "План Обычная строка раз первый второй сделано нет цитата мелко",
    );
    expect(noteImages(note)).toEqual([image]);
  });
});

describe("шкала дня", () => {
  it("выделение округляется до пяти минут и не уходит в будущее", () => {
    expect(selectSpan(61, 98, 600)).toEqual({ start: 60, minutes: 40 });
    expect(selectSpan(98, 61, 600)).toEqual({ start: 60, minutes: 40 });
    expect(selectSpan(560, 700, 601.5)).toEqual({ start: 560, minutes: 41 });
    expect(selectSpan(650, 700, 600)).toBeNull();
    expect(selectSpan(60, 61, 600)).toBeNull();
  });

  it("длиннее трёх часов не выделить", () => {
    expect(selectSpan(0, 500, 600)).toEqual({ start: 0, minutes: 180 });
    expect(selectSpan(500, 0, 600)).toEqual({ start: 320, minutes: 180 });
  });

  it("нажатие даёт запись целиком в прошлом", () => {
    expect(spanAt(100, 25, 600)).toEqual({ start: 100, minutes: 25 });
    expect(spanAt(590, 25, 600)).toEqual({ start: 575, minutes: 25 });
    expect(spanAt(5, 25, 10)).toBeNull();
    expect(spanAt(601, 25, 600)).toBeNull();
  });

  it("записи внахлёст стоят рядом", () => {
    const placed = layOut([
      { start: 0, minutes: 60 },
      { start: 30, minutes: 60 },
      { start: 60, minutes: 30 },
      { start: 120, minutes: 10 },
    ]);
    expect(placed.map(({ lane, lanes }) => [lane, lanes])).toEqual([[0, 2], [1, 2], [0, 2], [0, 1]]);
  });
});

it("тип картинки определяется по содержимому", () => {
  expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(() => imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toThrow();
});
