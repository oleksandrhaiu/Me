"use client";

import type { ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { weekdayNames } from "@/components/today/weekdays";
import { dateLocale, t } from "@/lib/i18n";
import { monthGrid, shiftMonth } from "@/lib/rules/progress";

export const monthName = (month: string, options: Intl.DateTimeFormatOptions = {}) =>
  new Intl.DateTimeFormat(dateLocale(), { month: "long", timeZone: "UTC", ...options }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

/** Месяц со стрелками. Каким будет день, решает экран. */
export function Month({
  month,
  first,
  last,
  onMonth,
  children,
}: {
  month: string;
  /** Самый ранний и самый поздний месяц. */
  first: string;
  last: string;
  onMonth: (month: string) => void;
  children: (day: string) => ReactNode;
}) {
  const arrow = (by: number, label: string, path: string, disabled: boolean) => (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={() => onMonth(shiftMonth(month, by))}
      className="icon-btn disabled:opacity-25"
    >
      <Icon path={path} />
    </button>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 aria-live="polite" className="font-bold first-letter:uppercase">
          {monthName(month, { year: "numeric" })}
        </h2>
        <div className="-mr-2 flex">
          {arrow(-1, t("Прошлый месяц"), ICONS.back, month <= first)}
          {arrow(1, t("Следующий месяц"), ICONS.next, month >= last)}
        </div>
      </div>
      <div className="grid grid-cols-7 justify-items-center gap-y-1 tabular-nums">
        {weekdayNames().map((name) => (
          <span key={name} className="pb-1 text-xs text-muted">
            {name}
          </span>
        ))}
        {monthGrid(month).map((day, index) => (day ? children(day) : <span key={index} />))}
      </div>
    </div>
  );
}
