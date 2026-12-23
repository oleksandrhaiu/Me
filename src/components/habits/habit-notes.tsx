"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { formatDate, formatShortDay } from "@/components/today/format";
import { t } from "@/lib/i18n";
import { MAX_HABIT_NOTE } from "@/lib/rules/habit-part";
import { addDays } from "@/lib/rules/time";

const PORTION = 5;

/** Заметки привычки: строка к выбранному дню и прошлые, нажал — открылся тот день. */
export function HabitNotes({
  notes,
  day,
  today,
  onDay,
  onSave,
}: {
  notes: Record<string, string>;
  day: string;
  today: string;
  onDay: (day: string) => void;
  /** Сохранилось ли: если нет, набранное остаётся в поле. */
  onSave: (day: string, note: string) => Promise<boolean>;
}) {
  const [shown, setShown] = useState(PORTION);
  const written = Object.keys(notes)
    .filter((item) => item !== day)
    .toSorted()
    .toReversed();
  const step = (to: string, label: string, path: string, disabled: boolean) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onDay(to)}
      className="icon-btn disabled:opacity-25"
    >
      <Icon path={path} className="size-3.5" />
    </button>
  );

  return (
    <section aria-label={t("Заметка")} className="flex flex-col gap-2">
      <div className="flex items-center">
        <h2 className="section-title flex-1">{t("Заметка")}</h2>
        {step(addDays(day, -1), t("Днём раньше"), ICONS.back, day <= addDays(today, -365))}
        <span aria-live="polite" className="min-w-20 text-center text-sm font-semibold">
          {formatShortDay(day, today)}
        </span>
        {step(addDays(day, 1), t("Днём позже"), ICONS.next, day >= today)}
      </div>
      <NoteField key={day} saved={notes[day] ?? ""} onSave={(note) => onSave(day, note)} />
      {written.length > 0 && (
        <ul className="-mx-2">
          {written.slice(0, shown).map((item) => (
            <li key={item}>
              <button
                type="button"
                onClick={() => onDay(item)}
                className="flex w-full items-baseline gap-3 rounded-control px-2 py-1.5 text-left text-sm transition-colors hover:bg-foreground/5 pointer-coarse:py-3"
              >
                <span className="w-16 shrink-0 text-muted tabular-nums">{formatDate(item)}</span>
                <span className="min-w-0 flex-1 break-words">{notes[item]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {written.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + PORTION * 2)}
          className="btn btn-sm self-center"
        >
          {t("Показать ещё")}
        </button>
      )}
    </section>
  );
}

function NoteField({
  saved,
  onSave,
}: {
  saved: string;
  onSave: (note: string) => Promise<boolean>;
}) {
  // null — не трогали: видно то, что сохранено.
  const [draft, setDraft] = useState<string | null>(null);

  async function commit() {
    if (draft === null) return;
    if (draft.trim() === saved) return setDraft(null);
    // Пока сохраняли, могли дописать: тогда набранное не трогаем.
    if (await onSave(draft.trim())) setDraft((now) => (now === draft ? null : now));
  }

  // Карточку могут закрыть, не выходя из поля: пальцем её просто смахивают.
  const leave = useRef(() => {});
  useEffect(() => {
    leave.current = () => {
      if (draft !== null && draft.trim() !== saved) void onSave(draft.trim());
    };
  });
  useEffect(() => () => leave.current(), []);

  return (
    <input
      value={draft ?? saved}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => void commit()}
      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
      aria-label={t("Заметка")}
      placeholder={t("Например, 5 км, легко")}
      maxLength={MAX_HABIT_NOTE}
      autoComplete="off"
      enterKeyHint="done"
      className="field"
    />
  );
}
