const EMOJI = new RegExp("\\p{Extended_Pictographic}|\\p{Regional_Indicator}{2}|\\u20E3", "u");
/** Длиннее не бывает: семья из четырёх с оттенками кожи. */
const MAX_LENGTH = 16;

/** Последний смайлик в тексте. Составные, вроде семьи или флага, считаются одним. */
export function lastEmoji(text: string): string | null {
  const parts = new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text);
  return (
    Array.from(parts, ({ segment }) => segment).findLast(
      (part) => EMOJI.test(part) && [...part].length <= MAX_LENGTH,
    ) ?? null
  );
}

/** Ровно один смайлик и ничего больше. */
export const isEmoji = (value: unknown): value is string =>
  typeof value === "string" && value !== "" && lastEmoji(value) === value;

/** Название со смайликом впереди: там, где это просто текст. */
export const withEmoji = ({ name, emoji }: { name: string; emoji?: string | null }) =>
  emoji ? `${emoji} ${name}` : name;
