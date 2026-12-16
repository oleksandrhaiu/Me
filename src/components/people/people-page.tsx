"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Screen } from "@/components/shell/screen";
import { Unread } from "./unread";

const TABS = [
  { href: "/people", label: "Лента" },
  { href: "/people/chats", label: "Сообщения" },
  { href: "/people/find", label: "Найти" },
];

/** Общий каркас раздела «Люди» с вкладками. */
export function PeoplePage({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <Screen title="Люди">
      <nav aria-label="Раздел «Люди»" className="flex max-w-2xl gap-1 rounded-control bg-white/5 p-1">
        {TABS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-muted transition-colors hover:text-foreground aria-[current=page]:bg-primary/25 aria-[current=page]:text-foreground"
          >
            {label}
            {href === "/people/chats" && <Unread />}
          </Link>
        ))}
      </nav>
      <div className="flex max-w-2xl flex-col gap-4">{children}</div>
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
          <div className="skeleton h-24 rounded-card" />
        </div>
      ))}
    </div>
  );
}
