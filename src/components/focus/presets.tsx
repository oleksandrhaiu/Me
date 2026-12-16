"use client";

import { useState } from "react";
import { formatDuration } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import type { FocusPreset } from "@/lib/today/types";
import { EntryDialog } from "./entry-dialog";

const NEW = { title: "", minutes: 25 };

/** Свои таймеры: одно нажатие, и фокус пошёл. */
export function Presets({ onStart }: { onStart: ((preset: FocusPreset) => void) | null }) {
  const { presets } = useToday().state.focus;
  const [editing, setEditing] = useState<FocusPreset | "new" | null>(null);

  return (
    <section aria-label="Мои таймеры" className="card flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Мои таймеры</h2>
        <button
          type="button"
          aria-label="Добавить таймер"
          onClick={() => setEditing("new")}
          className="btn size-9 p-0 text-lg"
        >
          +
        </button>
      </div>
      {presets.length === 0 && (
        <p className="text-sm text-muted">Например, «Чтение» на 45м</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {presets.map((preset) => (
          <li key={preset.id} className="flex items-center rounded-control bg-primary/12">
            <button
              type="button"
              disabled={!onStart}
              aria-label={`Начать: ${preset.title}`}
              onClick={() => onStart?.(preset)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-control px-3 py-2.5 text-left transition-colors hover:bg-primary/15 disabled:opacity-60"
            >
              <svg aria-hidden viewBox="0 0 16 16" className="size-3.5 shrink-0 text-primary" fill="currentColor">
                <path d="M4.5 2.6v10.8c0 .5.5.8.9.5l8.2-5.4a.6.6 0 0 0 0-1L5.4 2.1c-.4-.3-.9 0-.9.5Z" />
              </svg>
              <span className="min-w-0 flex-1 truncate font-semibold">{preset.title}</span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {formatDuration(preset.minutes)}
              </span>
            </button>
            <button
              type="button"
              aria-label={`Изменить: ${preset.title}`}
              onClick={() => setEditing(preset)}
              className="grid size-10 shrink-0 place-items-center text-muted transition-colors hover:text-foreground"
            >
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              >
                <path d="m3 13 .6-3L10.8 2.8a1 1 0 0 1 1.4 0l1 1a1 1 0 0 1 0 1.4L6 12.4 3 13Z" />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <EntryDialog
          title={editing === "new" ? "Новый таймер" : "Таймер"}
          path="/api/focus/presets"
          entry={editing === "new" ? NEW : editing}
          id={editing === "new" ? undefined : editing.id}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
