"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { Highlight } from "@/components/highlight";
import { Logo } from "@/components/logo";
import type { Person } from "@/lib/people/types";
import { isTaskPath } from "./task-paths";

const TABS = [
  {
    href: "/",
    label: "Дела",
    icon: "M9 11.5 11.5 14 20 5.5M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
  },
  {
    href: "/focus",
    label: "Фокус",
    icon: "M12 8v5l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM9.5 2h5",
  },
  {
    href: "/sleep",
    label: "Сон",
    icon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  },
  {
    href: "/state",
    label: "Состояние",
    // На телефоне все разделы не помещаются: такие открываются из угла экрана.
    desktop: true,
    icon: "M12 20s-8-4.7-8-10.3A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.7C20 15.3 12 20 12 20Z",
  },
  {
    href: "/games",
    label: "Игры",
    icon: "M7 11h4M9 9v4m6-1h.01M18 10h.01M7 6h10a5 5 0 0 1 5 5l-.6 4.8a2.6 2.6 0 0 1-4.5 1.4L15 15H9l-1.9 2.2a2.6 2.6 0 0 1-4.5-1.4L2 11a5 5 0 0 1 5-5Z",
  },
  {
    href: "/people",
    label: "Друзья",
    icon: "M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2a6.5 6.5 0 0 1 3.5 5.8",
  },
  {
    href: "/progress",
    label: "Прогресс",
    icon: "M8 3v3m8-3v3M4 10h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
  },
  {
    href: "/roadmaps",
    label: "Карты",
    desktop: true,
    icon: "M9 4 3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5 9 4Zm0 0v13m6-10.5v13",
  },
];

/** На телефоне нижнее меню, на компьютере узкая панель слева. */
export function AppNav({
  person,
}: {
  person: Pick<Person, "name" | "emoji" | "photo">;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Основная навигация"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-rail px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:static md:flex md:w-20 md:shrink-0 md:flex-col md:items-center md:gap-6 md:border-t-0 md:border-r md:bg-rail md:px-0 md:py-5"
    >
      <div className="hidden md:block">
        <Logo className="text-3xl" />
      </div>
      <ul className="relative mx-auto flex max-w-md md:mx-0 md:flex-col md:gap-2">
        <li aria-hidden className="contents">
          <Highlight />
        </li>
        {TABS.map(({ href, label, icon, desktop }) => {
          const active =
            pathname === href ||
            (href === "/" && isTaskPath(pathname)) ||
            (href !== "/" && pathname.startsWith(`${href}/`));
          return (
            <li key={href} className={`flex-1 ${desktop ? "max-md:hidden" : ""}`}>
              <Link
                href={href}
                prefetch
                aria-current={active ? "page" : undefined}
                data-active={active}
                className={`group relative flex flex-col items-center gap-0.5 rounded-control py-1.5 text-[0.6875rem] font-semibold transition-colors duration-150 active:scale-95 md:w-16 md:py-2 ${
                  active ? "text-primary" : "text-muted hover:text-foreground"
                }`}
              >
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
                <span className="relative">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/settings"
        prefetch
        aria-current={pathname === "/settings" ? "page" : undefined}
        className={`mt-auto hidden w-16 flex-col items-center gap-1 rounded-control py-2 text-[0.6875rem] font-semibold transition-colors md:flex ${
          pathname === "/settings" ? "bg-primary/15 text-primary" : "text-muted hover:text-foreground"
        }`}
      >
        <Avatar person={person} className="size-8 text-base" />
        Аккаунт
      </Link>
    </nav>
  );
}
