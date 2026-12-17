"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Highlight } from "@/components/highlight";
import { Screen } from "@/components/shell/screen";

const TABS = [
  { href: "/people", label: "Таблица" },
  { href: "/people/feed", label: "Лента" },
  { href: "/people/find", label: "Друзья" },
];

/** Общий каркас раздела «Рейтинг» с вкладками. */
export function PeoplePage({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Screen title="Рейтинг">
      <nav
        aria-label="Раздел «Рейтинг»"
        className="relative flex max-w-2xl gap-6 border-b border-white/8"
      >
        <Highlight className="border-b-2 border-primary" />
        {TABS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            data-active={pathname === href}
            className="relative pb-2.5 font-bold text-muted transition-colors hover:text-foreground aria-[current=page]:text-foreground"
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex max-w-2xl flex-col gap-6">{children}</div>
    </Screen>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-muted">{children}</p>;
}

export function Loading({ error }: { error?: string }) {
  if (error) return <Empty>{error}</Empty>;
  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        Загрузка
      </p>
      {[0, 1, 2].map((index) => (
        <div key={index} aria-hidden className="skeleton-in">
          <div className="skeleton h-16 rounded-control" />
        </div>
      ))}
    </div>
  );
}
