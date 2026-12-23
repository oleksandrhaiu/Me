"use client";

import { useState } from "react";
import { ICONS } from "@/components/icon";
import { formatDate, formatDay, formatShortDay } from "@/components/today/format";
import { plural, t } from "@/lib/i18n";
import { daysBetween, MAX_START_DAYS, MAX_TERM } from "@/lib/rules/habit-days";
import { addDays } from "@/lib/rules/time";
import { FormRow, PILL } from "./form-row";
import { Month } from "./month";

const TERMS = [21, 30, 100];
const FLAG = "M4 14V2.5h8L10 5.5l2 3H4";

const termOf = (start: string, end: string) => daysBetween(start, end) + 1;
const formatTerm = (days: number) => plural(days, "день|дня|дней");

/** Дата начала и срок — две строки формы. Какая раскрыта, решает форма. */
export function HabitDates({
  start,
  end,
  today,
  open,
  onOpen,
  onChange,
}: {
  start: string;
  end: string | null;
  today: string;
  open: string | null;
  onOpen: (key: "start" | "end" | null) => void;
  onChange: (start: string, end: string | null) => void;
}) {
  const toggle = (key: "start" | "end") => onOpen(open === key ? null : key);
  const term = end && termOf(start, end);

  return (
    <>
      <FormRow
        icon={ICONS.calendar}
        title={t("Начало")}
        value={formatShortDay(start, today, true)}
        open={open === "start"}
        onToggle={() => toggle("start")}
      >
        <DayMonth
          value={start}
          from={addDays(today, -MAX_START_DAYS)}
          to={addDays(today, MAX_START_DAYS)}
          today={today}
          // Срок той же длины едет вместе с началом.
          onPick={(day) => {
            onChange(day, term ? addDays(day, term - 1) : null);
            onOpen(null);
          }}
        />
        {start < today && (
          <p className="text-sm text-muted">
            {t("Прошлые дни можно отметить в календаре привычки")}
          </p>
        )}
      </FormRow>
      <FormRow
        icon={FLAG}
        title={t("Длительность")}
        value={
          end
            ? `${formatTerm(termOf(start, end))}, ${t("до {0}", formatDate(end))}`
            : t("Без срока")
        }
        open={open === "end"}
        onToggle={() => toggle("end")}
      >
        <div className="flex flex-wrap gap-2">
          {[null, ...TERMS].map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={term === days}
              onClick={() => {
                onChange(start, days ? addDays(start, days - 1) : null);
                onOpen(null);
              }}
              className={PILL}
            >
              {days ? formatTerm(days) : t("Без срока")}
            </button>
          ))}
        </div>
        <DayMonth
          key={start}
          value={end}
          from={start}
          to={addDays(start, MAX_TERM - 1)}
          today={today}
          onPick={(day) => {
            onChange(start, day);
            onOpen(null);
          }}
        />
      </FormRow>
    </>
  );
}

function DayMonth({
  value,
  from,
  to,
  today,
  onPick,
}: {
  value: string | null;
  from: string;
  to: string;
  today: string;
  onPick: (day: string) => void;
}) {
  const [month, setMonth] = useState((value ?? from).slice(0, 7));
  return (
    <Month month={month} first={from.slice(0, 7)} last={to.slice(0, 7)} onMonth={setMonth}>
      {(day) => (
        <button
          key={day}
          type="button"
          aria-pressed={day === value}
          aria-label={formatDay(day)}
          disabled={day < from || day > to}
          onClick={() => onPick(day)}
          className={`grid size-9 place-items-center rounded-full text-sm transition-colors disabled:text-muted/50 pointer-coarse:size-11 ${
            day === value ? "bg-primary/25 font-semibold" : "enabled:hover:bg-foreground/12"
          } ${day === today ? "ring-1 ring-foreground/30 ring-inset" : ""}`}
        >
          {Number(day.slice(8))}
        </button>
      )}
    </Month>
  );
}
