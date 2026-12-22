import {
  plainText,
  readInline,
  writeInline,
  type Inline,
  type InlineStyle,
} from "@/lib/rules/note";

/** Строка заметки в редактируемом элементе: разметка Markdown превращается в теги и обратно. */
const TAGS: Record<InlineStyle, string> = { bold: "b", italic: "i", strike: "s", code: "code" };
const STYLES: Record<string, InlineStyle> = {
  B: "bold",
  STRONG: "bold",
  I: "italic",
  EM: "italic",
  S: "strike",
  STRIKE: "strike",
  DEL: "strike",
  CODE: "code",
};

export function renderRich(field: HTMLElement, text: string) {
  field.replaceChildren(
    ...readInline(text).map(({ text, styles }) =>
      styles.reduceRight<Node>((inner, style) => {
        const tag = document.createElement(TAGS[style]);
        tag.append(inner);
        return tag;
      }, document.createTextNode(text)),
    ),
  );
}

/** Куски текста с их видом, до места until, если оно задано. */
function runsOf(field: HTMLElement, until = Infinity): Inline[] {
  const runs: Inline[] = [];
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  let at = 0;
  for (let node = walker.nextNode(); node && at < until; node = walker.nextNode()) {
    const text = (node.textContent ?? "").slice(0, until - at).replaceAll("\n", " ");
    at += text.length;
    const styles = new Set<InlineStyle>();
    for (let tag = node.parentElement; tag && tag !== field; tag = tag.parentElement) {
      if (STYLES[tag.tagName]) styles.add(STYLES[tag.tagName]);
      // Браузер иногда пишет вид не тегом, а стилем.
      if (Number(tag.style.fontWeight) >= 600 || tag.style.fontWeight === "bold") {
        styles.add("bold");
      }
      if (tag.style.fontStyle === "italic") styles.add("italic");
      if (tag.style.textDecorationLine === "line-through") styles.add("strike");
    }
    if (text) runs.push({ text, styles: [...styles] });
  }
  return runs;
}

export const readRich = (field: HTMLElement): string => writeInline(runsOf(field));

/** Где в строке стоит выделение, в видимых знаках. */
export function selectionIn(field: HTMLElement): { start: number; end: number } {
  const range = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0) : null;
  if (!range || !field.contains(range.startContainer)) return { start: 0, end: 0 };
  const before = document.createRange();
  before.setStart(field, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  return { start, end: start + (field.contains(range.endContainer) ? range.toString().length : 0) };
}

export function placeCaret(field: HTMLElement, at: number) {
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  range.selectNodeContents(field);
  range.collapse(at <= 0);
  let left = at;
  for (let node = walker.nextNode(); node && at > 0; node = walker.nextNode()) {
    const length = node.textContent!.length;
    if (left <= length) {
      range.setStart(node, left);
      range.collapse(true);
      break;
    }
    left -= length;
  }
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** Дописали «**слово**» руками — знаки сразу становятся видом, как в Notion. */
export function settleMarks(field: HTMLElement, text: string) {
  if (plainText(text) === field.textContent?.replaceAll("\n", " ")) return;
  const at = plainText(writeInline(runsOf(field, selectionIn(field).start))).length;
  renderRich(field, text);
  placeCaret(field, at);
  // Дальше пишем обычным текстом: иначе следующие слова тоже стали бы жирными.
  for (const command of ["bold", "italic", "strikeThrough"]) {
    if (document.queryCommandState(command)) document.execCommand(command);
  }
}

export type Format = InlineStyle;
const COMMANDS = { bold: "bold", italic: "italic", strike: "strikeThrough" } as const;

const codeAt = () => {
  const node = getSelection()?.anchorNode;
  const tag = node instanceof Element ? node : node?.parentElement;
  return tag?.closest<HTMLElement>("[data-block] code") ?? null;
};

export const hasFormat = (format: Format) =>
  format === "code" ? codeAt() !== null : document.queryCommandState(COMMANDS[format]);

/**
 * Меняет вид выделенного. Команды браузера считаются устаревшими, но работают везде и сами
 * разбираются с выделением, которое начинается внутри одного вида и кончается в другом.
 */
export function toggleFormat(format: Format) {
  if (format !== "code") return void document.execCommand(COMMANDS[format]);
  const selection = getSelection();
  const code = codeAt();
  const field = selection?.anchorNode?.parentElement?.closest<HTMLElement>("[data-block]");
  if (!selection || !field) return;
  if (code) {
    // Снимаем вид со всего кода, а не с одного выделенного куска.
    const whole = document.createRange();
    whole.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(whole);
    document.execCommand("removeFormat");
    return;
  }
  const { start, end } = selectionIn(field);
  const holder = document.createElement("code");
  holder.textContent = selection.toString();
  document.execCommand("insertHTML", false, holder.outerHTML);
  select(field, start, end);
}

/** Выделяет от и до в видимых знаках: после правки панель остаётся на месте. */
function select(field: HTMLElement, start: number, end: number) {
  const walker = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let at = 0;
  let begun = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const next = at + node.textContent!.length;
    if (!begun && start < next) {
      range.setStart(node, start - at);
      begun = true;
    }
    if (begun && end <= next) {
      range.setEnd(node, end - at);
      break;
    }
    at = next;
  }
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** Пробел в конце кода выводит из него: иначе весь остаток строки тоже стал бы кодом. */
export function leaveCode(field: HTMLElement): boolean {
  const code = codeAt();
  const selection = getSelection();
  if (!code || !selection?.isCollapsed) return false;
  const rest = document.createRange();
  rest.selectNodeContents(code);
  rest.setStart(selection.anchorNode!, selection.anchorOffset);
  if (rest.toString()) return false;
  const space = document.createTextNode(" ");
  code.after(space);
  selection.collapse(space, 1);
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  return true;
}
