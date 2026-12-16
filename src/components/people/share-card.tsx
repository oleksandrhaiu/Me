"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DIFFICULTY, DifficultyMark } from "@/components/today/difficulty";
import { formatDay, formatDuration, formatPoints } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import type { Share } from "@/lib/people/types";

const DAYS: Partial<Record<Intl.LDMLPluralRule, string>> = { one: "день", few: "дня" };
const formatStreak = (days: number) =>
  `${days} ${DAYS[new Intl.PluralRules("ru").select(days)] ?? "дней"} подряд`;

const SHORT = 5;

type Source = { kind: "post" | "message"; id: string };

/** Карточка того, чем поделились. source нужен, чтобы забрать список себе. */
export function ShareCard({ share, source }: { share: Share; source?: Source }) {
  const [open, setOpen] = useState(false);
  const heading = (icon: string, text: string) => (
    <p className="flex items-center gap-2 text-sm font-bold text-muted first-letter:uppercase">
      <span aria-hidden>{icon}</span>
      <span className="min-w-0 break-words">{text}</span>
    </p>
  );

  let content;
  if (share.kind === "day") {
    const facts = [
      formatPoints(share.points),
      share.focusMinutes > 0 && `${formatDuration(share.focusMinutes)} фокуса`,
      share.streak > 0 && formatStreak(share.streak),
    ].filter(Boolean);
    content = (
      <>
        {heading("📅", `Итог дня, ${formatDay(share.day)}`)}
        <p className="text-lg font-bold">{facts.join(" · ")}</p>
      </>
    );
  } else if (share.kind === "habit") {
    content = (
      <>
        {heading("🔁", "Привычка")}
        <p className="text-lg font-bold break-words">{share.name}</p>
        {share.streak > 0 && <p className="text-sm text-glow">{formatStreak(share.streak)}</p>}
      </>
    );
  } else if (share.kind === "task") {
    content = (
      <>
        {heading("✅", "Сделано")}
        <p className="text-lg font-bold break-words">{share.title}</p>
        <p className="flex items-center gap-2 text-sm text-muted">
          <DifficultyMark difficulty={share.difficulty} />
          {DIFFICULTY[share.difficulty].label}
          <span className="font-mono font-bold text-success">+{share.points}</span>
        </p>
      </>
    );
  } else {
    const done = share.kind === "done";
    const tasks = open ? share.tasks : share.tasks.slice(0, SHORT);
    content = (
      <>
        {share.kind === "done"
          ? heading("✅", `Сделано, ${formatDay(share.day)}`)
          : heading(share.emoji ?? "📋", share.title)}
        <ul className="flex flex-col gap-2">
          {tasks.map((task, index) => (
            <li
              key={index}
              className={`flex items-center gap-2.5 ${"parent" in task && task.parent !== null ? "pl-6" : ""}`}
            >
              <span
                aria-hidden
                className={`grid size-4.5 shrink-0 place-items-center rounded-md text-xs font-bold ${
                  done ? "bg-success text-background" : "border-2 border-white/20"
                }`}
              >
                {done && "✓"}
              </span>
              <span className="min-w-0 flex-1 break-words">{task.title}</span>
              <DifficultyMark difficulty={task.difficulty} />
            </li>
          ))}
        </ul>
        {share.tasks.length > SHORT && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="self-start py-1 text-sm font-bold text-primary"
          >
            {open ? "Свернуть" : `Ещё ${share.tasks.length - SHORT}`}
          </button>
        )}
        {share.kind === "list" && source && <TakeList source={source} />}
      </>
    );
  }
  return (
    <div className="flex flex-col gap-2.5 rounded-control border border-white/8 bg-background/40 p-4">
      {content}
    </div>
  );
}

function TakeList({ source }: { source: Source }) {
  const { setList, showToast } = useToday();
  const { run, pending, error } = useAction();
  const router = useRouter();

  async function take() {
    const listId = crypto.randomUUID();
    if (!(await run("POST", "/api/copies", { ...source, listId }))) return;
    showToast({ id: `copy-${listId}`, title: "Список добавлен" });
    setList(`list:${listId}`);
    router.push("/");
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={pending} onClick={take} className="btn px-3.5 py-2 text-sm">
        {pending ? "Добавляем…" : "Добавить себе"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
