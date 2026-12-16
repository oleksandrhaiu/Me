"use client";

import { useState } from "react";
import { ShareButton } from "@/components/people/share-button";
import { DifficultyMark } from "@/components/today/difficulty";
import { formatShortDay } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { useArchive } from "@/components/today/use-archive";
import { withTask } from "@/lib/rules/optimistic";
import type { Difficulty } from "@/lib/rules/points";

export interface HistoryTask {
  id: string;
  title: string;
  /** День, под которым дело стоит в списке. */
  day: string;
  note: string | null;
  difficulty: Difficulty;
  done: boolean;
}

const SMALL = "btn shrink-0 px-3 py-1.5 text-sm";

/** Список по дням с поиском: выполненные дела или архив. */
export function TaskHistory({
  kind,
  tasks,
  limit,
}: {
  kind: "done" | "archive";
  tasks: HistoryTask[];
  limit: number;
}) {
  const { state, act, showToast } = useToday();
  const { archive, restore } = useArchive();
  const [query, setQuery] = useState("");
  const [moved, setMoved] = useState<string[]>([]);
  const text = query.trim().toLowerCase();
  const left = tasks.filter(({ id }) => !moved.includes(id));
  const found = left.filter(
    ({ title, note }) => title.toLowerCase().includes(text) || note?.toLowerCase().includes(text),
  );
  const days = Map.groupBy(found, (task) => task.day);

  async function move(task: HistoryTask) {
    // Строка уходит сразу, а при ошибке возвращается.
    setMoved((current) => [...current, task.id]);
    if (await (kind === "done" ? archive : restore)(task)) return;
    setMoved((current) => current.filter((id) => id !== task.id));
  }

  function repeat({ title, difficulty }: HistoryTask) {
    const task = {
      id: crypto.randomUUID(),
      title,
      difficulty,
      priority: 0 as const,
      day: state.dayDate,
    };
    act("POST", "/api/tasks", task, withTask(task));
    showToast({ id: `repeat-${task.id}`, title: "Добавлено на сегодня", body: title });
  }

  if (left.length === 0) {
    return (
      <p className="py-12 text-center text-muted">
        {kind === "done" ? "Здесь появятся выполненные дела" : "В архиве пусто"}
      </p>
    );
  }
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Найти"
        placeholder="Найти"
        className="field"
      />
      {found.length === 0 && <p className="text-center text-muted">Ничего не нашлось</p>}
      {[...days].map(([day, items]) => (
        <section key={day} aria-label={formatShortDay(day, state.dayDate)}>
          <h2 className="flex items-center gap-2 px-3 pb-1 text-sm font-bold text-muted">
            <span className="first-letter:uppercase">{formatShortDay(day, state.dayDate)}</span>
            <span className="mr-auto font-mono">{items.length}</span>
            {kind === "done" && (
              <ShareButton item={{ kind: "done", day }} label="Поделиться делами за день" />
            )}
          </h2>
          <ul>
            {items.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control px-3 py-2.5 transition-colors hover:bg-white/5"
              >
                <DifficultyMark difficulty={task.difficulty} />
                <div className="min-w-40 flex-1">
                  <p className={`break-words ${task.done && kind === "archive" ? "text-muted line-through" : ""}`}>
                    {task.title}
                  </p>
                  {task.note && (
                    <p className="text-sm break-words whitespace-pre-line text-muted">{task.note}</p>
                  )}
                </div>
                <div className="ml-auto flex gap-2">
                  {kind === "done" && (
                    <button
                      type="button"
                      aria-label={`Повторить сегодня: ${task.title}`}
                      onClick={() => repeat(task)}
                      className={SMALL}
                    >
                      Повторить
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`${kind === "done" ? "В архив" : "Вернуть"}: ${task.title}`}
                    onClick={() => move(task)}
                    className={SMALL}
                  >
                    {kind === "done" ? "В архив" : "Вернуть"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {tasks.length === limit && (
        <p className="text-center text-sm text-muted">
          Показаны последние {limit}. Все дела можно скачать в аккаунте
        </p>
      )}
    </div>
  );
}
