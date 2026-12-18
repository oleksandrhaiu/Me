"use client";

import { useId, useState } from "react";
import { rememberLocale } from "@/components/language-provider";
import { LOCALES, LOCALE_NAMES, currentLocale, t, type Locale } from "@/lib/i18n";
import { request } from "./request";

/** Флаг языка: рисуем сами, эмодзи-флаги Windows показывает буквами. */
function Flag({ locale }: { locale: Locale }) {
  const id = useId();
  if (locale === "uk") {
    return (
      <svg aria-hidden viewBox="0 0 3 2" className="h-4 w-6 rounded-[3px]">
        <rect width="3" height="1" fill="#0057b7" />
        <rect y="1" width="3" height="1" fill="#ffd700" />
      </svg>
    );
  }
  if (locale === "ru") {
    return (
      <svg aria-hidden viewBox="0 0 9 6" className="h-4 w-6 rounded-[3px]">
        <rect width="9" height="2" fill="#fff" />
        <rect y="2" width="9" height="2" fill="#0039a6" />
        <rect y="4" width="9" height="2" fill="#d52b1e" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 60 30" className="h-4 w-6 rounded-[3px]">
      <clipPath id={`${id}a`}>
        <path d="M0 0v30h60V0z" />
      </clipPath>
      <clipPath id={`${id}b`}>
        <path d="M30 15h30v15zv15H0zH0V0zV0h30z" />
      </clipPath>
      <g clipPath={`url(#${id}a)`}>
        <path d="M0 0v30h60V0z" fill="#012169" />
        <path d="M0 0l60 30m0-30L0 30" stroke="#fff" strokeWidth="6" />
        <path d="M0 0l60 30m0-30L0 30" clipPath={`url(#${id}b)`} stroke="#c8102e" strokeWidth="4" />
        <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
        <path d="M30 0v30M0 15h60" stroke="#c8102e" strokeWidth="6" />
      </g>
    </svg>
  );
}

/** Язык приложения флагами. Страница открывается заново: тексты есть и в том, что пришло с сервера. */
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
    <div role="radiogroup" aria-label={t("Язык")} className="flex gap-1.5">
      {LOCALES.map((key) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={key === locale}
          aria-label={LOCALE_NAMES[key]}
          title={LOCALE_NAMES[key]}
          onClick={() => void choose(key)}
          className={`grid h-11 w-14 place-items-center rounded-control transition ${
            key === locale
              ? "bg-primary/20 ring-2 ring-primary"
              : "bg-white/5 opacity-70 hover:bg-white/10 hover:opacity-100"
          }`}
        >
          <Flag locale={key} />
        </button>
      ))}
    </div>
  );
}
