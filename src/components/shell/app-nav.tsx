"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { Highlight } from "@/components/highlight";
import { Logo } from "@/components/brand/logo";
import type { Person } from "@/lib/people/types";
import { FriendsRace } from "./friends-race";
import { isMePath } from "./me-tabs";
import { isTaskPath } from "./task-paths";

const TABS = [
  {
    href: "/",
    get label() {
      return t("Дела");
    },
    icon: "M9 11.5 11.5 14 20 5.5M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
  },
  {
    href: "/focus",
    get label() {
      return t("Фокус");
    },
    icon: "M12 8v5l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM9.5 2h5",
  },
  {
    href: "/games",
    get label() {
      return t("Игры");
    },
    icon: "M7 11h4M9 9v4m6-1h.01M18 10h.01M7 6h10a5 5 0 0 1 5 5l-.6 4.8a2.6 2.6 0 0 1-4.5 1.4L15 15H9l-1.9 2.2a2.6 2.6 0 0 1-4.5-1.4L2 11a5 5 0 0 1 5-5Z",
  },
  {
    href: "/sleep",
    get label() {
      return t("Сон");
    },
    icon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  },
  {
    href: "/roadmaps",
    get label() {
      return t("Карты");
    },
    icon: "M9 4 3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5 9 4Zm0 0v13m6-10.5v13",
  },
  // Прогресс, друзья и настройки: всё о самом человеке в одном месте.
  {
    href: "/progress",
    get label() {
      return t("Я");
    },
    icon: null,
  },
];

function isActive(href: string, path: string) {
  if (href === "/") return isTaskPath(path) || path === "/state";
  if (href === "/progress") return isMePath(path);
  return path === href || path.startsWith(`${href}/`);
}

/**
 * На телефоне нижнее меню, на компьютере полоса сверху: разделы по центру, человек справа.
 * Названия видны всегда, слева остаются только списки дел.
 */
export function AppNav({ person }: { person: Pick<Person, "name" | "emoji" | "photo"> }) {
  const pathname = usePathname();
  const onMe = isActive("/progress", pathname);

  return (
    <nav
      aria-label={t("Основная навигация")}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-rail px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:relative md:grid md:h-15 md:shrink-0 md:grid-cols-[1fr_auto_1fr] md:items-center md:border-0 md:bg-transparent md:px-5 md:py-0"
    >
      <div className="hidden md:block">
        <Logo id="nav" simple className="text-2xl" />
      </div>
      <ul className="relative mx-auto flex max-w-md md:max-w-none md:gap-0.5 md:rounded-full md:bg-white/5 md:p-1">
        <li aria-hidden className="contents">
          <Highlight className="rounded-full bg-primary/20" />
        </li>
        {TABS.map(({ href, label, icon }) => {
          const active = isActive(href, pathname);
          return (
            <li key={href} className={`flex-1 ${icon ? "" : "md:hidden"}`}>
              <Link
                href={href}
                prefetch
                data-active={active}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 rounded-full py-1 text-[0.6875rem] font-semibold transition-colors duration-150 active:scale-97 md:h-9 md:flex-row md:gap-2 md:px-4 md:py-0 md:text-sm pointer-coarse:md:h-11 ${
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                {icon ? (
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className={`size-6 md:size-4.5 ${active ? "text-primary" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={icon} />
                  </svg>
                ) : (
                  <Avatar person={person} className="size-6 text-sm" />
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="hidden items-center gap-2 justify-self-end md:flex">
        <FriendsRace />
        <Link
          href="/progress"
          prefetch
          aria-label={t("Я: прогресс, друзья и настройки")}
          title={t("Прогресс, друзья и настройки")}
          aria-current={onMe ? "page" : undefined}
          className={`block rounded-full p-1 transition ${
            onMe ? "bg-primary/20 ring-2 ring-primary" : "hover:bg-white/8"
          }`}
        >
          <Avatar person={person} className="size-8 text-base" />
        </Link>
      </div>
    </nav>
  );
}
