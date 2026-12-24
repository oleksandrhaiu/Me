"use client";

import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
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

/** Начало и конец — две строки с датами. Нажал на дату — под ней календарь, у конца ещё и готовые сроки. */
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
  const term = end ? termOf(start, end) : null;
  const date = (key: "start" | "end", label: string, value: string) => (
    <button
      type="button"
      aria-label={`${label}: ${value}`}
      aria-expanded={open === key}
      onClick={() => setOpen(open === key ? null : key)}
      className="-mr-2 flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted tabular-nums transition-colors hover:bg-foreground/8 hover:text-foreground aria-expanded:text-foreground pointer-coarse:h-10"
    >
      {value}
      <Icon
        path={ICONS.next}
        className={`size-3 transition-transform duration-200 ${open === key ? "-rotate-90" : "rotate-90"}`}
      />
    </button>
  );
  const ending =
    end && term ? `${formatShortDay(end, today, true)}, ${formatTerm(term)}` : t("Без срока");

  return (
    <div className="group-card">
      <Field
        title={t("Начало")}
        control={date("start", t("Начало"), formatShortDay(start, today, true))}
      >
        <Unfold show={open === "start"}>
          <DayMonth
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
        </Unfold>
      </Field>
      <Field title={t("Конец")} control={date("end", t("Конец"), ending)}>
        <Unfold show={open === "end"}>
          <div className="flex flex-col gap-2">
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
            <DayMonth
              key={start}
              value={end}
              from={start}
              to={addDays(start, MAX_TERM - 1)}
              today={today}
              onPick={(day) => {
                onChange(start, day);
                setOpen(null);
              }}
            />
          </div>
        </Unfold>
      </Field>
    </div>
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
