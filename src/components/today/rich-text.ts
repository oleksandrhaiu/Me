import { linkify } from "@/lib/rules/links";
import {
  plainText,
  readInline,
  readLink,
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
    ...readInline(text).map(({ text, styles, href }) => {
      const inner = styles.reduceRight<Node>((inner, style) => {
        const tag = document.createElement(TAGS[style]);
        tag.append(inner);
        return tag;
      }, document.createTextNode(text));
      if (!href) return inner;
      const link = document.createElement("a");
      link.href = href;
      link.append(inner);
      return link;
    }),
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
    let href: string | undefined;
    for (let tag = node.parentElement; tag && tag !== field; tag = tag.parentElement) {
      if (STYLES[tag.tagName]) styles.add(STYLES[tag.tagName]);
      if (tag.tagName === "A") href = readLink(tag.getAttribute("href") ?? "") ?? undefined;
      // Браузер иногда пишет вид не тегом, а стилем.
      if (Number(tag.style.fontWeight) >= 600 || tag.style.fontWeight === "bold") {
        styles.add("bold");
      }
      if (tag.style.fontStyle === "italic") styles.add("italic");
      if (tag.style.textDecorationLine === "line-through") styles.add("strike");
    }
    if (text) runs.push({ text, styles: [...styles], href });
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

/**
 * Адрес перед курсором становится ссылкой: дописали и поставили пробел, перешли на новую строку,
 * ушли с поля. all — вставили текст: берём все адреса. Возвращает новую строку или null.
 */
export function settleLinks(field: HTMLElement, { back = 0, all = false } = {}): string | null {
  const text = readRich(field);
  const { start } = selectionIn(field);
  const next = linkify(text, all ? undefined : start - back);
  if (next === text) return null;
  const focused = field.contains(document.activeElement);
  renderRich(field, next);
  if (focused) placeCaret(field, start);
  return next;
}

/** Ссылка под курсором или под началом выделения: где она в строке и куда ведёт. */
export function linkIn(field: HTMLElement): { start: number; end: number; href: string } | null {
  const caret = selectionIn(field);
  // У выделения смотрим первый его знак, у курсора — оба соседних.
  const inside = (start: number, end: number) =>
    caret.start === caret.end
      ? start <= caret.start && caret.start <= end
      : start <= caret.start && caret.start < end;
  let at = 0;
  let found: { start: number; end: number; href: string } | null = null;
  for (const { text, href } of runsOf(field)) {
    const end = at + text.length;
    if (href && found?.href === href && found.end === at) found.end = end;
    else if (found && inside(found.start, found.end)) return found;
    else found = href ? { start: at, end, href } : null;
    at = end;
  }
  return found && inside(found.start, found.end) ? found : null;
}

/** Привязывает адрес к тексту от start до end, null снимает ссылку. Вид букв остаётся. */
export function setLink(field: HTMLElement, start: number, end: number, href: string | null) {
  let at = 0;
  const runs = runsOf(field).flatMap((run) => {
    const cut = (from: number, to: number) => run.text.slice(Math.max(0, from), Math.max(0, to));
    const [from, to] = [start - at, end - at];
    at += run.text.length;
    return [
      { ...run, text: cut(0, from) },
      { ...run, text: cut(from, to), href: href ?? undefined },
      { ...run, text: cut(to, Infinity) },
    ].filter(({ text }) => text);
  });
  renderRich(field, writeInline(runs));
  field.focus({ preventScroll: true });
  placeCaret(field, end);
  field.dispatchEvent(new InputEvent("input", { bubbles: true }));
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

/** Пробел в конце кода или ссылки выводит наружу: иначе ими стал бы весь остаток строки. */
export function leaveInline(field: HTMLElement): boolean {
  const selection = getSelection();
  const node = selection?.anchorNode;
  const link = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(
    "[data-block] a",
  );
  const code = link ?? codeAt();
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
