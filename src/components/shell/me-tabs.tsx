"use client";

import { t } from "@/lib/i18n";
import { ICONS } from "@/components/icon";

/** Страницы о самом человеке: в меню аватарки, а на телефоне — в «Пульте». */
export const ME_PAGES = [
  {
    href: "/me",
    icon: ICONS.user,
    get label() {
      return t("Профиль");
    },
  },
  {
    href: "/progress",
    icon: ICONS.star,
    get label() {
      return t("Прогресс");
    },
  },
  {
    href: "/people",
    icon: ICONS.people,
    get label() {
      return t("Друзья");
    },
  },
  {
    href: "/settings",
    icon: ICONS.gear,
    get label() {
      return t("Настройки");
    },
  },
];

export const isIn = (href: string, path: string) => path === href || path.startsWith(`${href}/`);

export const isMePath = (path: string) => ME_PAGES.some(({ href }) => isIn(href, path));
