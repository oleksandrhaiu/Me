"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LISTS, tasksOf } from "./lists";
import { useToday } from "./today-provider";

const ARCHIVE_ICON = "M2 3h12v3H2zM3 6v6.5A.5.5 0 0 0 3.5 13h9a.5.5 0 0 0 .5-.5V6M6.5 9h3";

export function ArchiveLink() {
  const active = usePathname() === "/archive";
  return (
    <Link
      href="/archive"
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 rounded-control px-3 py-2.5 font-semibold transition-colors ${
        active ? "bg-primary/15 text-foreground" : "text-muted hover:text-foreground"
      }`}
    >
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className={`size-4.5 ${active ? "text-primary" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={ARCHIVE_ICON} />
      </svg>
      Архив
    </Link>
  );
}

/** Списки дел. На компьютере колонка слева, на телефоне строка над списком. */
export function ListNav({ horizontal = false }: { horizontal?: boolean }) {
  const { state, list, setList } = useToday();
  const router = useRouter();
  const onTasks = usePathname() === "/";

  return (
    <nav aria-label="Списки дел" className={`flex gap-1 ${horizontal ? "" : "flex-col"}`}>
      {LISTS.map(({ key, label, icon }) => {
        const active = onTasks && key === list;
        const open = tasksOf(key, state.tasks, state.dayDate).filter((task) => !task.done).length;
        return (
          <button
            key={key}
            type="button"
            aria-current={active ? "true" : undefined}
            onClick={() => {
              setList(key);
              if (!onTasks) router.push("/");
            }}
            className={`relative flex items-center gap-2 rounded-control font-semibold transition-colors ${
              horizontal ? "flex-1 justify-center px-1 py-2 text-sm" : "px-3 py-2.5"
            } ${active ? "text-foreground" : "text-muted hover:text-foreground"}`}
          >
            {active && (
              <motion.span
                layoutId={horizontal ? "list-tab" : "list-row"}
                className="absolute inset-0 rounded-control bg-primary/15"
              />
            )}
            {!horizontal && (
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className={`relative size-4.5 ${active ? "text-primary" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={icon} />
              </svg>
            )}
            <span className={`relative text-left ${horizontal ? "" : "flex-1"}`}>{label}</span>
            {open > 0 && (
              <span className="relative font-mono text-xs text-muted tabular-nums">{open}</span>
            )}
          </button>
        );
      })}
      {!horizontal && <ArchiveLink />}
    </nav>
  );
}
