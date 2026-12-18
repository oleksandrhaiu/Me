/**
 * Тексты на трёх языках. Ключ — сам русский текст, переводы лежат в en.ts и uk.ts, а тест
 * проверяет, что ни один не забыт. Вместо {0}, {1} встают значения.
 */
export const LOCALES = ["en", "uk", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export type Words = Record<string, string>;
export interface Language {
  locale: Locale;
  words: Words;
}

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  uk: "Українська",
  ru: "Русский",
};
export const LOCALE_COOKIE = "lang";

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale);

const RUSSIAN: Language = { locale: "ru", words: {} };
let read: () => Language | undefined | null = () => null;

/** Где брать язык: на сервере у каждого запроса он свой, в браузере один. */
export function readLanguageFrom(source: typeof read) {
  read = source;
}

const language = () => read() ?? RUSSIAN;

/** Для дат и чисел. Британский порядок: день раньше месяца, часов 24. */
export function dateLocale(): string {
  const { locale } = language();
  return locale === "en" ? "en-GB" : locale;
}

export const currentLocale = (): Locale => language().locale;

export function t(text: string, ...values: (string | number)[]): string {
  const { words } = language();
  const translated = words[text] ?? text;
  return values.length === 0
    ? translated
    : translated.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)]));
}

/** Число со словом в нужной форме. Формы через «|»: «очко|очка|очков», по-английски их две. */
export function plural(count: number, forms: string): string {
  const all = t(forms).split("|");
  const rule = new Intl.PluralRules(language().locale).select(count);
  const form = rule === "one" ? all[0] : rule === "few" ? (all[1] ?? all[0]) : all.at(-1);
  return `${count} ${form}`;
}
