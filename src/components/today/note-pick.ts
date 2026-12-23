import { readInline, writeInline, type InlineStyle } from "@/lib/rules/note";

/** Выделенные строки заметки: откуда начали и докуда дотянули. Порядок любой. */
export interface Picked {
  anchor: string;
  head: string;
}

/** Номера первой и последней выделенной строки. null — выделения нет или строк уже нет. */
export function pickedRange(
  rows: { id: string }[],
  picked: Picked | null,
): { from: number; to: number } | null {
  if (!picked) return null;
  const anchor = rows.findIndex(({ id }) => id === picked.anchor);
  const head = rows.findIndex(({ id }) => id === picked.head);
  if (anchor < 0 || head < 0) return null;
  return { from: Math.min(anchor, head), to: Math.max(anchor, head) };
}

/** Меняет вид сразу у нескольких строк: если он уже есть у всего текста, снимает. */
export function toggleStyle(texts: string[], style: InlineStyle): string[] {
  const lines = texts.map(readInline);
  const all = lines.flat().every(({ styles }) => styles.includes(style));
  return lines.map((runs) =>
    writeInline(
      runs.map((run) => ({
        ...run,
        styles: all
          ? run.styles.filter((item) => item !== style)
          : [...new Set([...run.styles, style])],
      })),
    ),
  );
}
