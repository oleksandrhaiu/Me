"use client";

import { useEffect, useRef } from "react";
import { MenuItem } from "@/components/menu";
import { t } from "@/lib/i18n";
import type { Mark } from "@/lib/rules/quick-add";
import type { Priority } from "@/lib/rules/tasks";
import type { TodayState } from "@/lib/today/types";
import { ListMark } from "./list-mark";
import { Flag, PRIORITY } from "./task-menus";
import { tagsOf } from "./lists";

/** Подсветка узнанных слов: тот же текст под полем, прозрачный, видны только плашки. */
export function QuickMarks({ text, marks }: { text: string; marks: Mark[] }) {
  if (marks.length === 0) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 py-1.5 break-words whitespace-pre-wrap text-transparent"
    >
      {marks.map(({ from, to }, index) => (
        <span key={from}>
          {text.slice(marks[index - 1]?.to ?? 0, from)}
          <span className="rounded-md bg-primary/25 box-decoration-clone shadow-[0_0_0_1px] shadow-primary/25">
            {text.slice(from, to)}
          </span>
        </span>
      ))}
    </div>
  );
}

export interface Hint {
  key: string;
  /** Что встанет в поле вместо набранного. */
  insert: string;
  title: string;
  mark:
    | { kind: "list" | "folder"; color: TodayState["lists"][number]["color"] }
    | { kind: "tag" }
    | { kind: "priority"; level: Priority };
}

const MAX_HINTS = 6;

/** Что подсказать, когда перед курсором «#уни», «@сро» или «!»: списки, папки, метки, приоритеты. */
export function findHints(before: string, state: TodayState): { from: number; hints: Hint[] } {
  const typed = /(^|\s)([#@~!])([^\s#@~!]*)$/.exec(before);
  if (!typed) return { from: 0, hints: [] };
  const [, , sign, query] = typed;
  const from = before.length - query.length - 1;
  if (sign === "!") {
    const hints = ([3, 2, 1] as const).map((level): Hint => ({
      key: `!${4 - level}`,
      insert: `!${4 - level}`,
      title: PRIORITY[level].label,
      mark: { kind: "priority", level },
    }));
    return { from, hints: query ? [] : hints };
  }
  const filled = new Set(state.lists.map(({ folderId }) => folderId));
  const all: Hint[] = [
    ...(sign === "@"
      ? []
      : [
          ...state.lists.map(({ id, title, color }): Hint => ({
            key: id,
            insert: `${sign}${title}`,
            title,
            mark: { kind: "list", color },
          })),
          ...state.folders
            .filter(({ id }) => filled.has(id))
            .map(({ id, title, color }): Hint => ({
              key: id,
              insert: `${sign}${title}`,
              title,
              mark: { kind: "folder", color },
            })),
        ]),
    ...(sign === "~"
      ? []
      : tagsOf(state.tasks).map((tag): Hint => ({
          key: `tag:${tag}`,
          insert: `@${tag}`,
          title: tag,
          mark: { kind: "tag" },
        }))),
  ];
  const wanted = query.toLowerCase();
  const rank = ({ title }: Hint) => (title.toLowerCase().startsWith(wanted) ? 0 : 1);
  const hints = all
    .filter(({ title }) => title.toLowerCase().includes(wanted))
    .toSorted((a, b) => rank(a) - rank(b))
    .slice(0, MAX_HINTS);
  // Уже набрано целиком — подсказывать нечего.
  const done = hints.length === 1 && hints[0].title.toLowerCase() === wanted;
  return { from, hints: done ? [] : hints };
}

/** Список подсказок: на компьютере под полем, на телефоне над формой. Курсор остаётся в поле. */
export function QuickHints({
  hints,
  active,
  docked,
  onPick,
}: {
  hints: Hint[];
  active: number;
  docked: boolean;
  onPick: (hint: Hint) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <div
      ref={list}
      role="group"
      aria-label={t("Подсказки")}
      onMouseDown={(event) => event.preventDefault()}
      className={`pop-in absolute z-30 flex flex-col overflow-y-auto overscroll-contain border border-foreground/10 bg-raised p-1 shadow-xl shadow-shade/50 ${
        docked
          ? "inset-x-0 bottom-full mb-2 max-h-52 rounded-card"
          : "top-12 left-8 max-h-72 w-64 rounded-control"
      }`}
    >
      {hints.map((hint, index) => (
        <MenuItem key={hint.key} selected={index === active} onSelect={() => onPick(hint)}>
          {hint.mark.kind === "priority" ? (
            <Flag priority={hint.mark.level} />
          ) : hint.mark.kind === "tag" ? (
            <span aria-hidden className="w-4.5 text-center text-muted">
              @
            </span>
          ) : (
            <ListMark kind={hint.mark.kind} color={hint.mark.color} />
          )}
          <span className="min-w-0 flex-1 truncate pointer-coarse:py-1.5">{hint.title}</span>
          {hint.mark.kind === "priority" && <span className="text-muted">{hint.insert}</span>}
        </MenuItem>
      ))}
    </div>
  );
}
