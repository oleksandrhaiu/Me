"use client";

import { useState } from "react";
import { rememberLocale } from "@/components/language-provider";
import { Segments } from "@/components/segments";
import { LOCALES, LOCALE_NAMES, currentLocale, t, type Locale } from "@/lib/i18n";
import { request } from "./request";

/**
 * Язык приложения — названием на самом языке, без флагов: язык не равен стране.
 * Страница открывается заново: тексты есть и в том, что пришло с сервера.
 */
export function LanguagePicker({ signedIn = true }: { signedIn?: boolean }) {
  const [locale, setLocale] = useState(currentLocale);

  async function choose(next: Locale) {
    if (next === locale) return;
    setLocale(next);
    rememberLocale(next);
    // В профиле язык нужен уведомлениям. Не сохранился — экран всё равно сменит язык.
    if (signedIn) await request("PUT", "/api/locale", { locale: next }).catch(console.error);
    window.location.reload();
  }

  return (
    <Segments
      label={t("Язык")}
      options={LOCALES.map((key) => ({ key, label: LOCALE_NAMES[key] }))}
      value={locale}
      onChange={(next) => void choose(next)}
      className="w-fit max-w-full"
    />
  );
}
