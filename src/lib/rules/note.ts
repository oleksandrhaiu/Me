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

export interface Inline {
  text: string;
  style?: "bold" | "italic" | "strike" | "code";
}

const INLINE = /\*\*(\S(?:.*?\S)?)\*\*|~~(\S(?:.*?\S)?)~~|`([^`]+)`|\*([^\s*](?:[^*]*[^\s*])?)\*/g;
const STYLES = ["bold", "strike", "code", "italic"] as const;

/** Разметка внутри строки: **жирный**, *курсив*, ~~зачёркнутый~~ и `код`. */
export function readInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let from = 0;
  for (const match of text.matchAll(INLINE)) {
    const end = match.index + match[0].length;
    const found = match.slice(1).findIndex((group) => group !== undefined);
    // «2*3*4» — умножение, а не курсив: звёздочки вплотную к буквам и цифрам не считаем.
    const inside = /[\p{L}\p{N}*]/u;
    if (
      STYLES[found] === "italic" &&
      (inside.test(text[match.index - 1] ?? "") || inside.test(text[end] ?? ""))
    )
      continue;
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: match[found + 1], style: STYLES[found] });
    from = end;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}

export const noteImages = (note: string): string[] =>
  readNote(note).flatMap(({ type, text }) => (type === "image" ? [text] : []));
