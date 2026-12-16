"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";

const TABS = [
  {
    href: "/",
    label: "Сегодня",
    icon: "M9 11.5 11.5 14 20 5.5M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
  },
  {
    href: "/focus",
    label: "Фокус",
    icon: "M12 8v5l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM9.5 2h5",
  },
  {
    href: "/progress",
    label: "Прогресс",
    icon: "M8 3v3m8-3v3M4 10h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
  },
  {
    href: "/settings",
    label: "Настройки",
    icon: "M4 7h9m4 0h3M4 17h3m4 0h9M17 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  },
];

/** На телефоне нижнее меню, на компьютере узкая панель слева. */
export function AppNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Основная навигация"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-rail/90 px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:static md:flex md:w-18 md:shrink-0 md:flex-col md:items-center md:gap-6 md:border-t-0 md:border-r md:bg-rail md:px-0 md:py-5"
    >
      <div className="hidden md:block">
        <Logo className="text-3xl" />
      </div>
      <ul className="mx-auto flex max-w-md md:mx-0 md:flex-col md:gap-2">
        {TABS.map(({ href, label, icon }) => {
          const active = pathname === href;
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                prefetch
                title={label}
                aria-current={active ? "page" : undefined}
                className={`group relative flex flex-col items-center gap-0.5 rounded-control py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-95 md:size-12 md:justify-center md:py-0 ${
                  active ? "text-primary" : "text-muted hover:text-foreground"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="active-tab"
                    className="absolute inset-0 rounded-control bg-primary/15"
                  />
                )}
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="relative size-6 transition-transform duration-150 group-hover:scale-110"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={icon} />
                </svg>
                <span className="relative md:sr-only">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
