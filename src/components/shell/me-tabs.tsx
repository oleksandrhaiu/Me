"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Highlight } from "@/components/highlight";
import { useInstalled } from "@/components/use-installed";

const TABS = [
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

/** Раздел «Я»: три страницы о самом человеке. Стоит на месте заголовка. */
export function MeTabs() {
  const path = usePathname();
  const installed = useInstalled();
  return (
    <nav aria-label={t("Я")} className="relative -my-1.5 -ml-3 flex md:-ml-4 pointer-coarse:-my-2">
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
            className={`relative rounded-full px-3 py-2 text-lg font-bold transition-colors pointer-coarse:py-2.5 md:px-4 ${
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
