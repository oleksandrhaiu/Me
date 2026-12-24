"use client";

import { useState } from "react";
import { formatDay } from "@/components/today/format";
import { t } from "@/lib/i18n";
import { addDays } from "@/lib/rules/time";
import { Month } from "./month";

/** Месяц отметок. Нажал на прошедший день — отметил или снял отметку. */
export function HabitMonth({
  days,
  isNeeded,
  isAwaited,
  isSkipped,
  notes = {},
  since,
  today,
  locked,
  onToggle,
}: {
  days: string[];
  /** Нужна ли привычка в этот день: расписание, начало и срок. */
  isNeeded: (day: string) => boolean;
  /** Ждали ли её именно в этот день: «раз в неделю» и пропуск — нет. */
  isAwaited: (day: string) => boolean;
  isSkipped: (day: string) => boolean;
  /** Заметки по дням: у такого дня точка. */
  notes?: Record<string, string>;
  since: string;
  today: string;
  /** Привычку сна руками не отмечают. */
  locked: boolean;
  onToggle: (day: string) => void;
}) {
  const last = today.slice(0, 7);
  const [month, setMonth] = useState(last);
  const done = new Set(days);
  const oldest = addDays(today, -365);

  return (
    <section aria-label={t("Календарь")}>
      <Month month={month} first={oldest.slice(0, 7)} last={last} onMonth={setMonth}>
        {(day) => {
          const marked = done.has(day);
          const needed = isNeeded(day);
          const missed = isAwaited(day) && day >= since && day < today;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={marked}
              aria-label={notes[day] ? `${formatDay(day)} · ${notes[day]}` : formatDay(day)}
              disabled={locked || day > today || day < oldest || (!needed && !marked)}
              onClick={() => onToggle(day)}
              title={notes[day] ?? (!marked && isSkipped(day) ? t("Пропуск") : undefined)}
              className={`relative grid size-9 place-items-center text-sm rounded-full transition-colors pointer-coarse:size-11 ${
                marked
                  ? "bg-done/25 font-semibold text-foreground enabled:hover:bg-done/30"
                  : isSkipped(day)
                    ? "border border-dashed border-foreground/30 text-muted enabled:hover:bg-foreground/12"
                    : missed
                      ? "bg-foreground/5 enabled:hover:bg-foreground/12"
                      : needed && day <= today
                        ? "enabled:hover:bg-foreground/12"
                        : "text-muted/50"
              } ${day === today ? "ring-1 ring-foreground/30 ring-inset" : ""}`}
            >
              {Number(day.slice(8))}
              {notes[day] && (
                <span
                  aria-hidden
                  className="absolute bottom-1 size-1 rounded-full bg-current pointer-coarse:bottom-1.5"
                />
              )}
            </button>
          );
        }}
      </Month>
    </section>
  );
}
