"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Highlight } from "@/components/highlight";

const TABS = [
  { href: "/progress", label: "Прогресс" },
  { href: "/people", label: "Друзья" },
  { href: "/settings", label: "Настройки" },
];

const isIn = (href: string, path: string) => path === href || path.startsWith(`${href}/`);

export const isMePath = (path: string) => TABS.some(({ href }) => isIn(href, path));

/** Раздел «Я»: три страницы о самом человеке. Стоит на месте заголовка. */
export function MeTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Я" className="relative -ml-3 flex">
      <Highlight className="rounded-full bg-white/8" />
      {TABS.map(({ href, label }) => {
        const active = isIn(href, path);
        return (
          <Link
            key={href}
            href={href}
            prefetch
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
