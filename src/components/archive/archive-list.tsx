"use client";

import { useState } from "react";
import { DifficultyMark } from "@/components/today/difficulty";
import { formatShortDay } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { withTask } from "@/lib/rules/optimistic";
import type { Difficulty } from "@/lib/rules/points";

export interface ArchivedTask {
  id: string;
  title: string;
  day: string;
  note: string | null;
  difficulty: Difficulty;
}

/** Сделанные дела по дням. Прошлые дни закрыты, но дело можно повторить сегодня. */
export function ArchiveList({ tasks, limit }: { tasks: ArchivedTask[]; limit: number }) {
  const { state, act, showToast } = useToday();
  const [query, setQuery] = useState("");
  const text = query.trim().toLowerCase();
  const found = tasks.filter(
    ({ title, note }) => title.toLowerCase().includes(text) || note?.toLowerCase().includes(text),
  );
  const days = Map.groupBy(found, (task) => task.day);

  function repeat({ title, difficulty }: ArchivedTask) {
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

  if (tasks.length === 0) {
    return <p className="py-12 text-center text-muted">Здесь появятся сделанные дела</p>;
  }
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Найти в архиве"
        placeholder="Найти в архиве"
        className="field"
      />
      {found.length === 0 && <p className="text-center text-muted">Ничего не нашлось</p>}
      {[...days].map(([day, items]) => (
        <section key={day} aria-label={formatShortDay(day, state.dayDate)}>
          <h2 className="flex justify-between px-3 pb-1 text-sm font-bold text-muted">
            <span className="first-letter:uppercase">{formatShortDay(day, state.dayDate)}</span>
            <span className="font-mono">{items.length}</span>
          </h2>
          <ul>
            {items.map((task) => (
              <li
                key={task.id}
                className="flex items-center gap-3 rounded-control px-3 py-2.5 transition-colors hover:bg-white/5"
              >
                <DifficultyMark difficulty={task.difficulty} />
                <div className="min-w-0 flex-1">
                  <p className="break-words">{task.title}</p>
                  {task.note && (
                    <p className="text-sm break-words whitespace-pre-line text-muted">{task.note}</p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label={`Повторить сегодня: ${task.title}`}
                  onClick={() => repeat(task)}
                  className="btn shrink-0 px-3 py-1.5 text-sm"
                >
                  Повторить
                </button>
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
