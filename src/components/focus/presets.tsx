"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { formatDuration } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import type { FocusPreset } from "@/lib/today/types";
import { EntryDialog } from "./entry-dialog";

const NEW = { title: "", minutes: 25 };

/** Свои таймеры: одно нажатие, и фокус пошёл. Изменить можно правой кнопкой или карандашом. */
export function Presets({ onStart }: { onStart: ((preset: FocusPreset) => void) | null }) {
  const { presets } = useToday().state.focus;
  const [editing, setEditing] = useState<FocusPreset | "new" | null>(null);

  return (
    <section aria-label={t("Мои таймеры")} className="flex max-w-md flex-wrap justify-center gap-2">
      {presets.map((preset) => (
        <span
          key={preset.id}
          onContextMenu={(event) => {
            event.preventDefault();
            setEditing(preset);
          }}
          className="group flex max-w-full items-center rounded-full bg-white/5 transition-colors hover:bg-white/10"
        >
          <button
            type="button"
            disabled={!onStart}
            aria-label={t("Начать: {0}", preset.title)}
            onClick={() => onStart?.(preset)}
            className="flex min-w-0 items-center gap-2 py-2 pl-4 text-sm font-semibold disabled:opacity-50"
          >
            <span className="truncate">{preset.title}</span>
            <span className="shrink-0 text-muted tabular-nums">
              {formatDuration(preset.minutes)}
            </span>
          </button>
          <button
            type="button"
            aria-label={t("Изменить: {0}", preset.title)}
            onClick={() => setEditing(preset)}
            className="grid size-9 shrink-0 place-items-center text-muted opacity-60 transition hover:text-foreground hover:opacity-100"
          >
            <Icon path={ICONS.edit} className="size-3.5" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => setEditing("new")}
        className="rounded-full px-4 py-2 text-sm font-semibold text-muted transition-colors hover:bg-white/5 hover:text-foreground"
      >
        {t("+ Свой таймер")}
      </button>
      {editing && (
        <EntryDialog
          title={editing === "new" ? t("Новый таймер") : t("Таймер")}
          path="/api/focus/presets"
          entry={editing === "new" ? NEW : editing}
          id={editing === "new" ? undefined : editing.id}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
