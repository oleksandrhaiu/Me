"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Highlight } from "@/components/highlight";
import { ICONS } from "@/components/icon";
import { useInstalled } from "@/components/use-installed";

/** Страницы о самом человеке: в меню аватарки, в «Пульте» и вкладками на телефоне. */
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

/**
 * Верх страниц раздела «Я». На телефоне — вкладки, на компьютере и планшете просто заголовок: там между
 * ними ходят через меню аватарки (me-menu.tsx).
 */
export function MeHead({ title }: { title: string }) {
  return (
    <>
      <p aria-hidden className="screen-title max-md:hidden">
        {title}
      </p>
      <MeTabs />
    </>
  );
}

function MeTabs() {
  const path = usePathname();
  const installed = useInstalled();
  return (
    <nav
      aria-label={t("Я")}
      className="relative -my-1.5 -ml-2 flex sm:-ml-3 md:hidden pointer-coarse:-my-2"
    >
      <Highlight className="rounded-full bg-foreground/8" />
      {ME_PAGES.map(({ href, label }) => {
        const active = isIn(href, path);
        return (
          <Link
            key={href}
            href={href}
            prefetch
            replace={installed}
            data-active={active}
            aria-current={active ? "page" : undefined}
            className={`relative rounded-full px-2 py-2 font-bold transition-colors max-[23.75rem]:text-[0.9375rem] sm:px-3 sm:text-lg pointer-coarse:py-2.5 ${
              active ? "" : "text-muted hover:text-foreground"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
