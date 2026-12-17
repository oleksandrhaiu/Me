"use client";

import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { useRemote } from "@/components/people/remote";
import { MAX_OUTLINE, readRoadmapSlug } from "@/lib/rules/roadmap-import";

type Body = { source: string } | { title: string; emoji: null; outline: string };

const TAB = "btn flex-1 text-sm text-muted aria-pressed:bg-primary/25 aria-pressed:text-foreground";

/** Готовая карта: с roadmap.sh по названию или ссылке, а с других сайтов — вставленным текстом. */
export function ReadyDialog({
  onImport,
  onClose,
}: {
  /** Возвращает текст ошибки или null. */
  onImport: (body: Body) => Promise<string | null>;
  onClose: () => void;
}) {
  const [byText, setByText] = useState(false);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = useRemote<{ id: string; title: string }[]>("/api/roadmaps/ready");

  async function run(name: string, body: Body) {
    setPending(name);
    setError(null);
    const failure = await onImport(body);
    setPending(null);
    setError(failure);
  }

  function paste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title")).trim();
    const outline = String(form.get("outline")).trim();
    if (title && outline) void run(title, { title, emoji: null, outline });
  }

  const word = query.trim().toLowerCase();
  const byLink = word.includes("roadmap.sh/") ? readRoadmapSlug(word) : null;
  const found = byLink
    ? [{ id: byLink, title: byLink }]
    : (ready.data ?? []).filter(
        ({ id, title }) => title.toLowerCase().includes(word) || id.includes(word),
      );

  return (
    <Modal title="Загрузить карту" onClose={onClose}>
      <div role="group" aria-label="Откуда" className="mt-4 flex gap-2">
        <button
          type="button"
          aria-pressed={!byText}
          onClick={() => setByText(false)}
          className={TAB}
        >
          roadmap.sh
        </button>
        <button type="button" aria-pressed={byText} onClick={() => setByText(true)} className={TAB}>
          Из текста
        </button>
      </div>
      {byText ? (
        <form onSubmit={paste} className="mt-4 flex flex-col gap-3">
          <input
            name="title"
            aria-label="Название"
            placeholder="Название карты"
            maxLength={60}
            autoComplete="off"
            required
            className="field"
          />
          <textarea
            name="outline"
            aria-label="Карта текстом"
            placeholder={"Основы\n  - Синтаксис\n  - Типы данных\nФункции\n  - Аргументы"}
            rows={9}
            maxLength={MAX_OUTLINE}
            required
            className="field resize-none"
          />
          <p className="text-sm text-muted">Строка — блок. Отступ или дефис кладёт его внутрь.</p>
          <button type="submit" disabled={pending !== null} className="btn btn-primary py-3">
            Создать
          </button>
        </form>
      ) : (
        <>
          <input
            aria-label="Найти карту"
            placeholder="Название или ссылка"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            autoFocus
            className="field mt-4"
          />
          <ul className="-mx-2 mt-3 h-80 overflow-y-auto [scrollbar-width:thin]">
            {found.map(({ id, title }) => (
              <li key={id}>
                <button
                  type="button"
                  disabled={pending !== null}
                  onClick={() => void run(id, { source: id })}
                  className="flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left font-semibold transition-colors hover:bg-white/6 disabled:opacity-50"
                >
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  {pending === id ? (
                    <span className="text-sm font-normal text-muted">Загружаю…</span>
                  ) : (
                    <Icon path={ICONS.plus} className="size-4 shrink-0 text-muted" />
                  )}
                </button>
              </li>
            ))}
            {found.length === 0 && (
              <li className="px-3 py-2 text-muted">
                {ready.data ? "Такой нет" : (ready.error ?? "Загружаю…")}
              </li>
            )}
          </ul>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Modal>
  );
}
