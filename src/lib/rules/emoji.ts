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

/** Смайлик, который виден картинкой: «™» и «©» формально тоже смайлики, но в названии это буквы. */
const PICTURE = new RegExp("\\p{Emoji_Presentation}|\\p{Regional_Indicator}{2}|\\uFE0F", "u");

/**
 * Смайлик из названия переезжает на своё место, в тексте его не остаётся. Их несколько — берём последний.
 * emoji null — в названии его и не было. Пробел в конце не трогаем: название ещё набирают.
 */
export function takeEmoji(text: string): { name: string; emoji: string | null } {
  let emoji: string | null = null;
  const parts = new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text);
  const rest = Array.from(parts, ({ segment }) => {
    if (!isEmoji(segment) || !PICTURE.test(segment)) return segment;
    emoji = segment;
    return "";
  }).join("");
  return emoji ? { name: rest.replace(/ {2,}/g, " ").trimStart(), emoji } : { name: text, emoji };
}
