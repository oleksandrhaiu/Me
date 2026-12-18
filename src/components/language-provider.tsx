"use client";

import { createContext, use, useEffect, type ReactNode } from "react";
import { LOCALE_COOKIE, readLanguageFrom, type Language, type Locale } from "@/lib/i18n";

const LanguageContext = createContext<Language | null>(null);
/** В браузере язык один на всю вкладку, поэтому тексты доступны и вне рендера. */
let inBrowser: Language | null = null;
const keepInBrowser = (language: Language) => {
  if (typeof window !== "undefined") inBrowser = language;
};

readLanguageFrom(() =>
  // На сервере одновременно рисуются страницы разных людей: язык берём из контекста. Условный
  // вызов use разрешён, а t() там зовут только при рендере.
  typeof window === "undefined" ? use(LanguageContext) : inBrowser,
);

export const rememberLocale = (locale: Locale) => {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
};

export function LanguageProvider({
  language,
  children,
}: {
  language: Language;
  children: ReactNode;
}) {
  keepInBrowser(language);
  // Дальше сервер не ищет язык в профиле на каждом переходе.
  useEffect(() => rememberLocale(language.locale), [language.locale]);
  return <LanguageContext value={language}>{children}</LanguageContext>;
}
