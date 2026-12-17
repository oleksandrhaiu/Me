/** Слова в названии и картинка к ним (public/maps). Порядок важен: первое совпадение побеждает. */
const THEMES: [cover: string, words: RegExp][] = [
  ["ai", /\b(ai|ml|llm|gpt)\b|machine|prompt|нейро|искусств|(^|\s)ии(\s|$)/],
  ["frontend", /front|фронт|react|vue|angular|css|html|next\.?js|вёрст|верст/],
  ["backend", /back|бэк|бек|server|сервер|devops|docker|kuber|linux|aws|cloud|api|апи|nginx/],
  ["hardware", /sql|database|redis|mongo|баз[аы] данн|элект|железо|arduino|кибер|cyber|security/],
  [
    "code",
    /python|питон|пайтон|java|script|type|rust|golang|\bgo\b|c\+\+|c#|php|kotlin|swift|git|код|программ|алгоритм|computer|тест|\bqa\b/,
  ],
  ["design", /design|дизайн|figma|фигма|\bux\b|рисов|фото/],
  ["music", /music|музык|гитар|пиан|вокал|песн|звук/],
  ["sport", /sport|спорт|(^|\s)(зал|бег)(\s|$)|трениров|здоров|йог|поход|путеш/],
];

/** Фон карточки по названию карты. Не угадали тему — звёздное небо. */
export function coverOf(title: string): string {
  const text = title.toLowerCase();
  const theme = THEMES.find(([, words]) => words.test(text))?.[0] ?? "any";
  return `/maps/${theme}.webp`;
}
