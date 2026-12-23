/** Регистр и точки над буквами («ё», «ї») в поиске не важны. */
export const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\u0308/g, "")
    .trim();

/**
 * Насколько строка подходит: 0 — нет, 1 — слова нашлись внутри, 2 — какое-то слово так начинается,
 * 3 — сама строка так начинается. Найтись должны все слова запроса, порядок не важен.
 */
export function matchScore(text: string, query: string): number {
  const [line, wanted] = [plain(text), plain(query)];
  if (!wanted) return 0;
  if (!wanted.split(/\s+/).every((word) => line.includes(word))) return 0;
  if (line.startsWith(wanted)) return 3;
  const first = wanted.split(/\s+/)[0];
  return line.split(/[^\p{L}\p{M}\p{N}]+/u).some((word) => word.startsWith(first)) ? 2 : 1;
}

/** Подходящие, лучшие сверху. При равном счёте порядок прежний. */
export const search = <T>(items: T[], query: string, textOf: (item: T) => string): T[] =>
  items
    .map((item) => ({ item, score: matchScore(textOf(item), query) }))
    .filter(({ score }) => score > 0)
    .toSorted((a, b) => b.score - a.score)
    .map(({ item }) => item);
