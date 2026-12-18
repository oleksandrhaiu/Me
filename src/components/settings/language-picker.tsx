"use client";

import { useState } from "react";
import { rememberLocale } from "@/components/language-provider";
import { Segments } from "@/components/segments";
import { LOCALES, LOCALE_NAMES, currentLocale, t, type Locale } from "@/lib/i18n";
import { request } from "./request";

const OPTIONS = LOCALES.map((key) => ({ key, label: LOCALE_NAMES[key] }));

/** Язык приложения. Страница открывается заново: тексты есть и в том, что пришло с сервера. */
export function LanguagePicker({ signedIn = true }: { signedIn?: boolean }) {
  const [locale, setLocale] = useState(currentLocale);

  async function choose(next: Locale) {
    setLocale(next);
    rememberLocale(next);
    // В профиле язык нужен уведомлениям. Не сохранился — экран всё равно сменит язык.
    if (signedIn) await request("PUT", "/api/locale", { locale: next }).catch(console.error);
    window.location.reload();
  }

  return <Segments label={t("Язык")} options={OPTIONS} value={locale} onChange={choose} />;
}
