"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { ListDialog } from "./list-dialog";
import { LISTS, tagsOf, tasksOf, type ListKey } from "./lists";
import { useToday } from "./today-provider";

const PAGES = [
  {
    href: "/done",
    label: "Выполненные",
    icon: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM5.5 8.2l1.8 1.8 3.2-3.6",
  },
  { href: "/archive", label: "Архив", icon: ICONS.archive },
];

function PageLink({ href, label, icon }: (typeof PAGES)[number]) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-2 rounded-control px-3 py-2.5 font-semibold transition-colors ${
        active ? "bg-primary/15 text-foreground" : "text-muted hover:text-foreground"
      }`}
    >
      <Icon path={icon} className={`size-4.5 ${active ? "text-primary" : ""}`} />
      {label}
    </Link>
  );
}

/** Списки дел. На компьютере колонка слева, на телефоне строки над списком. */
export function ListNav({ horizontal = false }: { horizontal?: boolean }) {
  const { state, list, setList } = useToday();
  const router = useRouter();
  const onTasks = usePathname() === "/";
  const [creating, setCreating] = useState(false);

  const button = (key: ListKey, label: string, icon: string, chip = false) => {
    const active = onTasks && key === list;
    const open = tasksOf(key, state.tasks, state.dayDate).filter((task) => !task.done).length;
    const shape = chip
      ? "shrink-0 bg-white/5 px-3 py-1.5 text-sm"
      : horizontal
        ? "flex-1 justify-center px-1 py-2 text-sm"
        : "px-3 py-2.5";
    return (
      <button
        key={key}
        type="button"
        aria-current={active ? "true" : undefined}
        onClick={() => {
          setList(key);
          if (!onTasks) router.push("/");
        }}
        className={`relative flex items-center gap-2 rounded-control font-semibold transition-colors ${shape} ${
          active ? "text-foreground" : "text-muted hover:text-foreground"
        }`}
      >
        {active && (
          <motion.span
            layoutId={horizontal ? "list-tab" : "list-row"}
            className="absolute inset-0 rounded-control bg-primary/15"
          />
        )}
        {!horizontal && (
          <Icon path={icon} className={`relative size-4.5 ${active ? "text-primary" : ""}`} />
        )}
        <span className={`relative min-w-0 truncate text-left ${horizontal ? "" : "flex-1"}`}>
          {label}
        </span>
        {open > 0 && (
          <span className="relative font-mono text-xs text-muted tabular-nums">{open}</span>
        )}
      </button>
    );
  };
  const main = LISTS.map(({ key, label, icon }) => button(key, label, icon));
  const own = state.lists.map(({ id, title }) =>
    button(`list:${id}`, title, ICONS.list, horizontal),
  );
  const tags = tagsOf(state.tasks).map((tag) =>
    button(`tag:${tag}`, horizontal ? `#${tag}` : tag, ICONS.tag, horizontal),
  );
  const add = (className: string) => (
    <button
      type="button"
      aria-label="Новый список"
      title="Новый список"
      onClick={() => setCreating(true)}
      className={`grid shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground ${className}`}
    >
      <Icon path={ICONS.plus} />
    </button>
  );

  return (
    <nav aria-label="Списки дел" className="flex flex-col gap-1">
      {horizontal ? (
        <>
          <div className="flex gap-1">{main}</div>
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
            {own}
            {tags}
            {add("size-9 bg-white/5")}
          </div>
        </>
      ) : (
        <>
          {main}
          {PAGES.map((page) => (
            <PageLink key={page.href} {...page} />
          ))}
          <div className="mt-3 flex items-center justify-between pr-1 pl-3 text-sm font-bold text-muted">
            <h2>Списки</h2>
            {add("size-7")}
          </div>
          {own}
          {tags.length > 0 && <h2 className="mt-3 px-3 pb-1 text-sm font-bold text-muted">Метки</h2>}
          {tags}
        </>
      )}
      {creating && <ListDialog onClose={() => setCreating(false)} />}
    </nav>
  );
}
