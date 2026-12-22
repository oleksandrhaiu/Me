/**
 * Заметка хранится обычным текстом с разметкой Markdown, строка на блок: так её можно
 * прочитать в выгрузке, а старые заметки остаются как были.
 */
export type BlockType =
  "text" | `h${1 | 2 | 3 | 4 | 5 | 6}` | "bullet" | "number" | "check" | "quote" | "line" | "image";

export interface Block {
  type: BlockType;
  /** У картинки здесь её номер. */
  text: string;
  done?: boolean;
}

export const MAX_NOTE = 10_000;
const IMAGE = /^!\[\]\(image:([0-9a-f-]{36})\)$/i;

export function readBlock(line: string): Block {
  const image = IMAGE.exec(line);
  if (image) return { type: "image", text: image[1] };
  if (/^(---|\*\*\*)$/.test(line)) return { type: "line", text: "" };
  const heading = /^(#{1,6}) (.*)$/.exec(line);
  if (heading) return { type: `h${heading[1].length as 1}`, text: heading[2] };
  const check = /^(?:[-*] )?\[([ xXхХ]?)\] (.*)$/.exec(line);
  if (check) return { type: "check", text: check[2], done: check[1].trim() !== "" };
  const bullet = /^[-*] (.*)$/.exec(line);
  if (bullet) return { type: "bullet", text: bullet[1] };
  const number = /^\d{1,3}[.)] (.*)$/.exec(line);
  if (number) return { type: "number", text: number[1] };
  const quote = /^> (.*)$/.exec(line);
  if (quote) return { type: "quote", text: quote[1] };
  return { type: "text", text: line };
}

export const readNote = (note: string): Block[] => note.split("\n").map(readBlock);

/** Номер пункта в своём списке: каждый новый список начинается с единицы. */
export function numberAt(blocks: Block[], index: number): number {
  let start = index;
  while (start > 0 && blocks[start - 1].type === "number") start -= 1;
  return index - start + 1;
}

export function writeNote(blocks: Block[]): string {
  return blocks
    .map(({ type, text, done }, index) => {
      if (type === "image") return `![](image:${text})`;
      if (type === "line") return "---";
      if (type === "bullet") return `- ${text}`;
      if (type === "number") return `${numberAt(blocks, index)}. ${text}`;
      if (type === "check") return `- [${done ? "x" : " "}] ${text}`;
      if (type === "quote") return `> ${text}`;
      if (type === "text") return text;
      return `${"#".repeat(Number(type[1]))} ${text}`;
    })
    .join("\n")
    .trimEnd();
}

export type InlineStyle = "bold" | "strike" | "italic" | "code";
export interface Inline {
  text: string;
  styles: InlineStyle[];
  /** Адрес, если текст — ссылка. */
  href?: string;
}

/** Только обычные адреса: по «javascript:» из чужого текста ничего не откроется. */
const HREF = "(?:https?:\\/\\/|mailto:)[^\\s()]+";
/** Внутри текста ссылки можно и [скобки], но парные. */
const LINK = new RegExp(`\\[((?:[^\\[\\]]|\\[[^\\[\\]]*\\])+)\\]\\((${HREF})\\)`, "g");
const SAFE = new RegExp(`^${HREF}$`);
const isLinkText = (text: string) => text.trim() !== "" && /^(?:[^[\]]|\[[^[\]]*\])+$/.test(text);

/**
 * Адрес из того, что ввели: «site.com» получает https, почта — mailto. Знаки разметки кодируем,
 * иначе строка прочиталась бы неверно. null — это не адрес.
 */
export function readLink(value: string): string | null {
  const typed = value.trim();
  if (!typed || /\s/.test(typed)) return null;
  const mail = /^[^@/:]+@[^@/:]+\.[^@/:]+$/.test(typed);
  const full = mail
    ? `mailto:${typed}`
    : /^[a-z][a-z\d+.-]*:(?!\d)/i.test(typed)
      ? typed
      : `https://${typed}`;
  if (!URL.canParse(full)) return null;
  const url = new URL(full);
  if (url.protocol !== "mailto:" && !/^(localhost|.+\..+|\[.+\])$/.test(url.hostname)) return null;
  const href = url.href.replace(
    /[()*~`[\]]/g,
    (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return SAFE.test(href) ? href : null;
}

const INLINE =
  /\*\*(\S(?:.*?\S)?)\*\*(?!\*)|~~(\S(?:.*?\S)?)~~|\*([^\s*](?:[^*]*[^\s*])?)\*|`([^`]+)`/g;
/** Порядок и у групп выражения, и у вложенности: жирный снаружи, код внутри. */
const STYLES = ["bold", "strike", "italic", "code"] as const;
const MARKS: Record<InlineStyle, string> = { bold: "**", strike: "~~", italic: "*", code: "`" };

/** Невидимый разделитель: ставится, где знаки соседних кусков слиплись бы («**а***б*»). */
const GAP = "\u200b";

/**
 * Разметка внутри строки: **жирный**, *курсив*, ~~зачёркнутый~~, `код` и [ссылка](https://…),
 * в том числе вместе.
 */
export function readInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let from = 0;
  for (const match of text.matchAll(LINK)) {
    if (!match[1].trim()) continue;
    parts.push(...readStyles(text.slice(from, match.index)));
    parts.push(...readStyles(match[1]).map((run) => ({ ...run, href: match[2] })));
    from = match.index + match[0].length;
  }
  return [...parts, ...readStyles(text.slice(from))];
}

function readStyles(text: string, outer: InlineStyle[] = []): Inline[] {
  const parts: Inline[] = [];
  const push = (part: string) => {
    const visible = part.replaceAll(GAP, "");
    if (visible) parts.push({ text: visible, styles: outer });
  };
  let from = 0;
  for (const match of text.matchAll(INLINE)) {
    const end = match.index + match[0].length;
    const found = match.slice(1).findIndex((group) => group !== undefined);
    const style = STYLES[found];
    // «2*3*4» — умножение, а не курсив.
    const math = /[\p{N}*]/u;
    if (
      style === "italic" &&
      (math.test(text[match.index - 1] ?? "") || math.test(text[end] ?? ""))
    )
      continue;
    push(text.slice(from, match.index));
    const styles = [...outer, style];
    const inner = match[found + 1];
    parts.push(...(style === "code" ? [{ text: inner, styles }] : readStyles(inner, styles)));
    from = end;
  }
  push(text.slice(from));
  return parts;
}

function write(runs: Inline[], gap: string, [style, ...rest]: readonly InlineStyle[]): string {
  if (!style) return runs.map(({ text }) => text).join("");
  const parts: string[] = [];
  for (let from = 0; from < runs.length;) {
    const on = runs[from].styles.includes(style);
    let to = from + 1;
    while (to < runs.length && runs[to].styles.includes(style) === on) to += 1;
    const inner = write(runs.slice(from, to), gap, rest);
    // Знаки прижаты к словам, пробелы остаются снаружи: иначе разметка не прочитается.
    const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
    parts.push(on && core ? before + MARKS[style] + core + MARKS[style] + after : inner);
    from = to;
  }
  return parts.join(gap);
}

/** Ссылка снаружи, вид букв внутри неё. */
function writeLinks(runs: Inline[], gap: string): string {
  const parts: string[] = [];
  for (let from = 0; from < runs.length;) {
    const { href } = runs[from];
    let to = from + 1;
    while (to < runs.length && runs[to].href === href) to += 1;
    const inner = write(runs.slice(from, to), gap, STYLES);
    parts.push(href && SAFE.test(href) && isLinkText(inner) ? `[${inner}](${href})` : inner);
    from = to;
  }
  return parts.join(gap);
}

/** Каждый видимый знак со своим видом: так сравниваются строки, нарезанные по-разному. */
const letters = (runs: Inline[]) =>
  runs
    .flatMap(({ text, styles, href = "" }) =>
      [...text].filter((sign) => sign.trim()).map((sign) => sign + styles.toSorted().join() + href),
    )
    .join(" ");

/** Обратно в разметку. Соседние куски с общим видом получают одни знаки на всех. */
export function writeInline(runs: Inline[]): string {
  const text = writeLinks(runs, "");
  return letters(readInline(text)) === letters(runs) ? text : writeLinks(runs, GAP);
}

/** Склеивает две строки: «**а**» и «**б**» — это «**аб**». */
export const joinInline = (before: string, after: string): string =>
  writeInline([...readInline(before), ...readInline(after)]);

/** Текст без знаков разметки: таким его видно на экране. */
export const plainText = (text: string): string =>
  readInline(text)
    .map((run) => run.text)
    .join("");

/** Часть строки от и до в видимых знаках, вид сохраняется. */
export function sliceInline(text: string, from: number, to = Infinity): string {
  let at = 0;
  return writeInline(
    readInline(text).flatMap((run) => {
      const part = run.text.slice(Math.max(0, from - at), Math.max(0, to - at));
      at += run.text.length;
      return part ? [{ ...run, text: part }] : [];
    }),
  );
}

export const noteImages = (note: string): string[] =>
  readNote(note).flatMap(({ type, text }) => (type === "image" ? [text] : []));
