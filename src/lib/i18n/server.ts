import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUserId } from "@/lib/supabase/user";
import { EN } from "./en";
import {
  LOCALES,
  LOCALE_COOKIE,
  isLocale,
  readLanguageFrom,
  t,
  type Language,
  type Locale,
} from "./index";
import { UK } from "./uk";

const WORDS = { en: EN, uk: UK, ru: {} };
export const languageOf = (locale: Locale): Language => ({ locale, words: WORDS[locale] });

// У экрана язык один на весь запрос, у запросов к API и действий — на цепочку вызовов.
const rendered = cache((): { language?: Language } => ({}));
const running = new AsyncLocalStorage<Language>();
readLanguageFrom(() => running.getStore() ?? rendered().language);

/** Выбранный язык, потом сохранённый в профиле, потом язык браузера. */
const findLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  const userId = await currentUserId();
  if (userId) {
    const { data } = await createAdminClient()
      .from("profiles")
      .select("locale")
      .eq("user_id", userId)
      .maybeSingle();
    if (isLocale(data?.locale)) return data.locale;
  }
  const accepted = (await headers()).get("accept-language") ?? "";
  const known = accepted.split(",").map((item) => item.trim().slice(0, 2).toLowerCase());
  return known.find((item): item is Locale => LOCALES.some((locale) => locale === item)) ?? "en";
});

/** Первая строка каждой страницы с текстами: после неё работает t(). */
export async function loadLanguage(): Promise<Language> {
  const language = languageOf(await findLocale());
  rendered().language = language;
  return language;
}

/**
 * То же для серверных действий: enterLanguage(await loadLanguage()). Вызов не async намеренно:
 * из async-функции язык не дошёл бы до того, кто её вызвал.
 */
export const enterLanguage = (language: Language) => running.enterWith(language);

export const withLanguage = <T>(language: Language, work: () => Promise<T>): Promise<T> =>
  running.run(language, work);

/** Название вкладки браузера: export const generateMetadata = pageTitle("Сон"). */
export const pageTitle = (title: string) => async () => {
  await loadLanguage();
  return { title: t(title) };
};
