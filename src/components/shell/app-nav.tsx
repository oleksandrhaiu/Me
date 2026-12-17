"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { Highlight } from "@/components/highlight";
import { Logo } from "@/components/logo";
import type { Person } from "@/lib/people/types";
import { isMePath } from "./me-tabs";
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
    href: "/games",
    label: "Игры",
    icon: "M7 11h4M9 9v4m6-1h.01M18 10h.01M7 6h10a5 5 0 0 1 5 5l-.6 4.8a2.6 2.6 0 0 1-4.5 1.4L15 15H9l-1.9 2.2a2.6 2.6 0 0 1-4.5-1.4L2 11a5 5 0 0 1 5-5Z",
  },
  {
    href: "/sleep",
    label: "Сон",
    icon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  },
  {
    href: "/roadmaps",
    label: "Карты",
    icon: "M9 4 3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5 9 4Zm0 0v13m6-10.5v13",
  },
  // Прогресс, друзья и настройки: всё о самом человеке в одном месте.
  { href: "/progress", label: "Я", icon: null },
];

function isActive(href: string, path: string) {
  if (href === "/") return isTaskPath(path) || path === "/state";
  if (href === "/progress") return isMePath(path);
  return path === href || path.startsWith(`${href}/`);
}

/**
 * На телефоне нижнее меню. На компьютере плавающая панель из значков: под мышью и с
 * клавиатуры она раскрывается поверх экрана и показывает названия.
 */
export function AppNav({ person }: { person: Pick<Person, "name" | "emoji" | "photo"> }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Основная навигация"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-rail px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:relative md:flex md:w-22 md:shrink-0 md:items-center md:border-0 md:bg-transparent md:p-0"
    >
      <div className="absolute top-6 left-0 hidden w-full justify-center md:flex">
        <Logo className="text-3xl" />
      </div>
      <ul className="nav-dock relative mx-auto flex max-w-md md:absolute md:left-4 md:mx-0 md:flex-col md:gap-1 md:p-1.5">
        <li aria-hidden className="contents">
          <Highlight className="rounded-full bg-primary/20" />
        </li>
        {TABS.map(({ href, label, icon }) => {
          const active = isActive(href, pathname);
          return (
            <li
              key={href}
              className={`flex-1 ${icon ? "" : "md:mt-1 md:border-t md:border-white/8 md:pt-2"}`}
            >
              <Link
                href={href}
                prefetch
                aria-current={active ? "page" : undefined}
                className={`group flex flex-col items-center gap-0.5 rounded-full py-1 text-[0.6875rem] font-semibold transition-colors duration-150 active:scale-97 md:py-0 ${
                  active ? "text-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                <span
                  data-active={active}
                  className={`relative grid h-8 w-14 shrink-0 place-items-center md:size-11 ${active ? "text-primary" : ""}`}
                >
                  {icon ? (
                    <svg
                      aria-hidden
                      viewBox="0 0 24 24"
                      className="size-6 transition-transform duration-150 group-hover:scale-110"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={icon} />
                    </svg>
                  ) : (
                    <Avatar person={person} className="size-7 text-sm" />
                  )}
                </span>
                <span className="nav-label">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
