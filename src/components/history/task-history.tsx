"use client";

import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { ShowMore } from "@/components/show-more";
import { DifficultyMark } from "@/components/today/difficulty";
import { formatShortDay } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { useArchive } from "@/components/today/use-archive";
import { withTask } from "@/lib/rules/optimistic";
import type { HistoryPage, HistoryTask } from "@/lib/today/types";

export type { HistoryTask };

/** На телефоне у выполненной задачи два действия: значками, чтобы строка осталась одной. */
const PAIR = "max-md:icon-btn md:btn md:btn-sm";

/** Сколько ждать после набора, прежде чем искать в базе. */
const SEARCH_MS = 300;

const pagePath = (kind: string, from: number, query: string) =>
  `/api/tasks/history?kind=${kind}&from=${from}&q=${encodeURIComponent(query)}`;

/**
 * Список по дням с поиском: выполненные дела или архив. Грузится порциями по 10, поиск идёт
 * в базе, а не по уже загруженному.
 */
export function TaskHistory({ kind, first }: { kind: "done" | "archive"; first: HistoryPage }) {
  const { state, act, showToast } = useToday();
  const { archive, restore } = useArchive();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState<{ query: string; page: HistoryPage }>({
    query: "",
    page: first,
  });
  const [moved, setMoved] = useState<string[]>([]);
  const text = query.trim();

  // Набор в поиске: через паузу — первая порция найденного. Пустой поиск — то, что пришло сразу.
  useEffect(() => {
    if (text === shown.query) return;
    const timer = setTimeout(async () => {
      if (!text) return setShown({ query: "", page: first });
      const response = await fetch(pagePath(kind, 0, text));
      if (response.ok) setShown({ query: text, page: (await response.json()) as HistoryPage });
    }, SEARCH_MS);
    return () => clearTimeout(timer);
  }, [text, shown.query, kind, first]);

  async function loadMore() {
    // Перенесённые в архив (или из него) из выборки на сервере ушли: сдвиг меньше на них.
    const gone = shown.page.tasks.filter(({ id }) => moved.includes(id)).length;
    const response = await fetch(pagePath(kind, shown.page.tasks.length - gone, shown.query));
    if (!response.ok) throw new Error(String(response.status));
    const next = (await response.json()) as HistoryPage;
    setShown((current) => ({
      query: current.query,
      page: { tasks: [...current.page.tasks, ...next.tasks], more: next.more },
    }));
  }

  const found = shown.page.tasks.filter(({ id }) => !moved.includes(id));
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
    showToast({ id: `repeat-${task.id}`, title: t("Добавлено на сегодня"), body: title });
  }

  if (first.tasks.length === 0 && moved.length === 0) {
    return (
      <p className="py-12 text-center text-muted">
        {kind === "done" ? t("Здесь появятся выполненные задачи") : t("В архиве пусто")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label={t("Найти")}
        placeholder={t("Найти")}
        className="field"
      />
      {found.length === 0 && (
        <p className="text-center text-muted">
          {shown.query
            ? t("Ничего не нашлось")
            : kind === "done"
              ? t("Здесь появятся выполненные задачи")
              : t("В архиве пусто")}
        </p>
      )}
      {[...days].map(([day, items]) => (
        <section key={day} aria-label={formatShortDay(day, state.dayDate)}>
          <h2 className="group-title flex items-center gap-2 px-4 pb-2">
            <span className="first-letter:uppercase">{formatShortDay(day, state.dayDate)}</span>
            <span className="tabular-nums">{items.length}</span>
          </h2>
          <ul className="group-card">
            {items.map((task) => (
              <li
                key={task.id}
                className="row-line flex items-center gap-3 rounded-control px-3 py-2.5 transition-colors hover:bg-white/5"
              >
                <DifficultyMark difficulty={task.difficulty} />
                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words ${task.done && kind === "archive" ? "text-muted line-through" : ""}`}
                  >
                    {task.title}
                  </p>
                  {task.note && (
                    <p className="text-sm break-words whitespace-pre-line text-muted">
                      {task.note}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2 max-md:-mr-2 max-md:gap-0">
                  {kind === "done" && (
                    <button
                      type="button"
                      aria-label={t("Повторить сегодня: {0}", task.title)}
                      onClick={() => repeat(task)}
                      title={t("Повторить")}
                      className={PAIR}
                    >
                      <Icon path={ICONS.repeat} className="size-4.5 md:hidden" />
                      <span className="max-md:hidden">{t("Повторить")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`${kind === "done" ? t("В архив") : t("Вернуть")}: ${task.title}`}
                    onClick={() => move(task)}
                    title={kind === "done" ? t("В архив") : t("Вернуть")}
                    className={kind === "done" ? PAIR : "btn btn-sm"}
                  >
                    {kind === "done" && (
                      <Icon path={ICONS.archive} className="size-4.5 md:hidden" />
                    )}
                    <span className={kind === "done" ? "max-md:hidden" : ""}>
                      {kind === "done" ? t("В архив") : t("Вернуть")}
                    </span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown.page.more && <ShowMore onMore={loadMore} />}
    </div>
  );
}
