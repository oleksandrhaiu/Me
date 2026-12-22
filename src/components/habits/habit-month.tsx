"use client";

import { useState } from "react";
import { formatDay } from "@/components/today/format";
import { t } from "@/lib/i18n";
import { isHabitDay, type Schedule } from "@/lib/rules/habit-days";
import { addDays } from "@/lib/rules/time";
import { Month } from "./month";

/** Месяц отметок. Нажал на прошедший день — отметил или снял отметку. */
export function HabitMonth({
  days,
  schedule,
  since,
  today,
  locked,
  onToggle,
}: {
  days: string[];
  schedule: Schedule;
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
          const needed = isHabitDay(schedule, day);
          const missed = needed && day >= since && day < today;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={marked}
              aria-label={formatDay(day)}
              disabled={locked || day > today || day < oldest || (!needed && !marked)}
              onClick={() => onToggle(day)}
              className={`grid size-9 place-items-center text-sm rounded-full transition-colors pointer-coarse:size-11 ${
                marked
                  ? "bg-success/20 font-semibold text-success enabled:hover:bg-success/30"
                  : missed
                    ? "bg-foreground/5 enabled:hover:bg-foreground/12"
                    : needed && day <= today
                      ? "enabled:hover:bg-foreground/12"
                      : "text-muted/50"
              } ${day === today ? "ring-1 ring-foreground/30 ring-inset" : ""}`}
            >
              {Number(day.slice(8))}
            </button>
          );
        }}
      </Month>
    </section>
  );
}
