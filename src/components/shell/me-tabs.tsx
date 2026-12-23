"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Highlight } from "@/components/highlight";
import { useInstalled } from "@/components/use-installed";

const TABS = [
  {
    href: "/me",
    get label() {
      return t("Профиль");
    },
  },
  {
    href: "/progress",
    get label() {
      return t("Прогресс");
    },
  },
  {
    href: "/people",
    get label() {
      return t("Друзья");
    },
  },
  {
    href: "/settings",
    get label() {
      return t("Настройки");
    },
  },
];

const isIn = (href: string, path: string) => path === href || path.startsWith(`${href}/`);

export const isMePath = (path: string) => TABS.some(({ href }) => isIn(href, path));

/** Раздел «Я»: четыре страницы о самом человеке. Стоит на месте заголовка. */
export function MeTabs() {
  const path = usePathname();
  const installed = useInstalled();
  return (
    <nav
      aria-label={t("Я")}
      className="relative -my-1.5 -ml-2 flex sm:-ml-3 md:-ml-4 pointer-coarse:-my-2"
    >
      <Highlight className="rounded-full bg-foreground/8" />
      {TABS.map(({ href, label }) => {
        const active = isIn(href, path);
        return (
          <Link
            key={href}
            href={href}
            prefetch
            replace={installed}
            data-active={active}
            aria-current={active ? "page" : undefined}
            className={`relative rounded-full px-2 py-2 font-bold transition-colors max-[23.75rem]:text-[0.9375rem] sm:px-3 sm:text-lg md:px-4 pointer-coarse:py-2.5 ${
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
