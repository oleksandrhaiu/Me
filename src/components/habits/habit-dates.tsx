"use client";

import { useState } from "react";
import { Unfold } from "@/components/unfold";
import { formatDay, formatShortDay } from "@/components/today/format";
import { plural, t } from "@/lib/i18n";
import { daysBetween, MAX_START_DAYS, MAX_TERM } from "@/lib/rules/habit-days";
import { addDays } from "@/lib/rules/time";
import { Field, PILL } from "./form-parts";
import { Month } from "./month";

const TERMS = [21, 30, 100];

const termOf = (start: string, end: string) => daysBetween(start, end) + 1;
const formatTerm = (days: number) => plural(days, "день|дня|дней");

/** Начало и конец — две плитки с датами, под ними готовые сроки. Календарь открывается, только если нажать на дату. */
export function HabitDates({
  start,
  end,
  today,
  onChange,
}: {
  start: string;
  end: string | null;
  today: string;
  onChange: (start: string, end: string | null) => void;
}) {
  const [open, setOpen] = useState<"start" | "end" | null>(null);
  const term = end && termOf(start, end);
  const tile = (key: "start" | "end", label: string, value: string) => (
    <button
      type="button"
      aria-expanded={open === key}
      onClick={() => setOpen(open === key ? null : key)}
      className={`flex min-h-14 flex-col justify-center rounded-control px-3.5 text-left transition-colors ${
        open === key ? "bg-primary/20" : "bg-foreground/4 hover:bg-foreground/8"
      }`}
    >
      <span className="text-xs text-muted">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </button>
  );

  return (
    <Field
      title={t("Длительность")}
      aside={term && <span className="text-muted tabular-nums">{formatTerm(term)}</span>}
    >
      <div className="grid grid-cols-2 gap-1.5">
        {tile("start", t("Начало"), formatShortDay(start, today, true))}
        {tile("end", t("Конец"), end ? formatShortDay(end, today, true) : t("Без срока"))}
      </div>
      <Unfold show={open !== null}>
        <div className="py-1">
          {open === "end" ? (
            <DayMonth
              key={`end-${start}`}
              value={end}
              from={start}
              to={addDays(start, MAX_TERM - 1)}
              today={today}
              onPick={(day) => {
                onChange(start, day);
                setOpen(null);
              }}
            />
          ) : (
            <DayMonth
              key="start"
              value={start}
              from={addDays(today, -MAX_START_DAYS)}
              to={addDays(today, MAX_START_DAYS)}
              today={today}
              // Срок той же длины едет вместе с началом.
              onPick={(day) => {
                onChange(day, term ? addDays(day, term - 1) : null);
                setOpen(null);
              }}
            />
          )}
        </div>
      </Unfold>
      <div className="flex flex-wrap gap-1.5">
        {[null, ...TERMS].map((days) => (
          <button
            key={days}
            type="button"
            aria-pressed={term === days}
            onClick={() => {
              onChange(start, days ? addDays(start, days - 1) : null);
              setOpen(null);
            }}
            className={PILL}
          >
            {days ? formatTerm(days) : t("Без срока")}
          </button>
        ))}
      </div>
    </Field>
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
  const [month, setMonth] = useState((value ?? (from < today ? today : from)).slice(0, 7));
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
