import type { Locale } from "@/lib/i18n";
import { BACKEND } from "./backend";
import { BACKEND_EN, FRONTEND_EN } from "./en";
import { FRONTEND } from "./frontend";
import { BACKEND_UK, FRONTEND_UK } from "./uk";

/** Карты, которые мы собрали сами. У человека появляется своя копия, её можно менять. */
export const READY = {
  frontend: {
    emoji: "🎨",
    slug: "frontend",
    title: { en: "Frontend", uk: "Фронтенд", ru: "Фронтенд" },
    text: { en: FRONTEND_EN, uk: FRONTEND_UK, ru: FRONTEND },
  },
  backend: {
    emoji: "⚙️",
    slug: "backend",
    title: { en: "Backend", uk: "Бекенд", ru: "Бэкенд" },
    text: { en: BACKEND_EN, uk: BACKEND_UK, ru: BACKEND },
  },
};

/** Сайты с украинской версией. У остальных есть английская. */
const UKRAINIAN =
  /git-scm\.com|react\.dev|fastapi|12factor|letsencrypt|flexboxfroggy|cssgridgarden/;

function localLink(link: string, locale: Locale): string {
  const inUkrainian = locale === "uk" && UKRAINIAN.test(link);
  if (inUkrainian) {
    return link.replace("//ru.", "//uk.").replace("/ru/", "/uk/").replace("#ru", "#uk");
  }
  return link
    .replace("mozilla.org/ru/", "mozilla.org/en-US/")
    .replace("//ru.", "//")
    .replace("git-scm.com/book/ru/", "git-scm.com/book/en/")
    .replace(/(docs\.github\.com|nginx\.org)\/ru\//, "$1/en/")
    .replace("/ru/", "/")
    .replace("?hl=ru", "?hl=en")
    .replace("#ru", "");
}

/** Карта на нужном языке: в строках меняются только название, заметка и язык материалов. */
export function readyMap(name: keyof typeof READY, locale: Locale) {
  const { emoji, slug, title, text } = READY[name];
  if (locale === "ru") return { emoji, slug, title: title.ru, text: text.ru };
  const translated = text[locale].split("\n");
  const lines = text.ru.split("\n").map((line, index) => {
    const [head, , ...links] = line.split(" | ");
    const mark = /^\s*[#-]\s*[!+?*]?/.exec(head)![0];
    return [mark + translated[index], ...links.map((link) => localLink(link, locale))].join(" | ");
  });
  return { emoji, slug, title: title[locale], text: lines.join("\n") };
}
