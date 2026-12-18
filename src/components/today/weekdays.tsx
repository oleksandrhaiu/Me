"use client";

import { t } from "@/lib/i18n";
import type { Weekdays } from "@/lib/rules/habit-days";

export const weekdayNames = () => [t("Пн"), t("Вт"), t("Ср"), t("Чт"), t("Пт"), t("Сб"), t("Вс")];

const ALL = [1, 2, 3, 4, 5, 6, 7];

/** Дни словами: «Каждый день», «По будням», «По выходным» или «Пн, Ср, Пт». */
export function weekdaysLabel(weekdays: Weekdays) {
  if (weekdays === null) return t("Каждый день");
  const text = weekdays.join();
  if (text === "1,2,3,4,5") return t("По будням");
  if (text === "6,7") return t("По выходным");
  const names = weekdayNames();
  return weekdays.map((day) => names[day - 1]).join(", ");
}

/** Семь кружков с понедельника: какие дни нужна привычка. Последний день не снять. */
export function WeekdayPicker({
  value,
  onChange,
}: {
  value: Weekdays;
  onChange: (value: Weekdays) => void;
}) {
  const days = value ?? ALL;
  const names = weekdayNames();
  return (
    <div role="group" aria-label={t("Дни недели")} className="flex gap-1.5">
      {ALL.map((day) => {
        const on = days.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            disabled={on && days.length === 1}
            onClick={() => {
              const next = on ? days.filter((item) => item !== day) : [...days, day].toSorted();
              onChange(next.length === 7 ? null : next);
            }}
            className={`grid size-9 place-items-center rounded-full text-xs font-bold transition-colors ${
              on
                ? "bg-primary/85 text-white hover:bg-primary"
                : "bg-white/6 text-muted hover:bg-white/10 hover:text-foreground"
            }`}
          >
            {names[day - 1]}
          </button>
        );
      })}
    </div>
  );
}
