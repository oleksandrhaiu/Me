"use client";

import type { ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { useStoredSet } from "@/components/use-stored-set";

/** Свёрнутые разделы списка помнит устройство. */
/** folded — раздел свёрнут, пока его не раскрыли: тогда устройство помнит раскрытые. */
export function useSection(
  key: string,
  { folded = false } = {},
): [closed: boolean, toggle: () => void] {
  const [closed, toggleClosed] = useStoredSet("me:closed-sections");
  const [opened, toggleOpened] = useStoredSet("me:opened-sections");
  if (folded) return [!opened.has(key), () => toggleOpened(key)];
  return [closed.has(key), () => toggleClosed(key)];
}

/** Заголовок раздела: название, сколько внутри, по нажатию сворачивается. */
export function SectionHead({
  title,
  count,
  closed,
  onToggle,
  children,
}: {
  title: string;
  count?: ReactNode;
  closed: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="group/head flex h-11 items-center gap-1 pr-3.5">
      <h2 className="min-w-0 flex-1">
        <button
          type="button"
          aria-expanded={!closed}
          onClick={onToggle}
          className="flex h-11 w-full items-center gap-2 rounded-control pl-3.5 text-left font-bold"
        >
          {title}
          <span className="font-normal text-muted tabular-nums">{count}</span>
          <Icon
            path={ICONS.next}
            className={`size-3 text-muted transition-transform duration-150 ${closed ? "" : "rotate-90"}`}
          />
        </button>
      </h2>
      {children}
    </div>
  );
}
