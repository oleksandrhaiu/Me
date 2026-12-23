"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { formatDate, formatDay, formatShortDay } from "@/components/today/format";
import { Unfold } from "@/components/unfold";
import { plural, t } from "@/lib/i18n";
import { daysBetween, MAX_START_DAYS, MAX_TERM } from "@/lib/rules/habit-days";
import { addDays } from "@/lib/rules/time";
import { Month } from "./month";

const TERMS = [21, 30, 100];
const CALENDAR = "M3 4.5h10v9H3zM3 7.5h10M5.5 2.5v3M10.500 2.5v3";
const FLAG = "M4 14V2.5h8L10 5.5l2 3H4";

const termOf = (start: string, end: string) => daysBetween(start, end) + 1;
const formatTerm = (days: number) => plural(days, "день|дня|дней");

/** Дата начала и срок: в строке видно выбранное, календарь раскрывается под ней. */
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
  const toggle = (key: "start" | "end") => setOpen(open === key ? null : key);
  const term = end && termOf(start, end);

  return (
    <section aria-label={t("Начало и срок")} className="flex flex-col">
      <Row
        icon={CALENDAR}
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
            setOpen(null);
          }}
        />
        {start < today && (
          <p className="pt-2 text-sm text-muted">
            {t("Прошлые дни можно отметить в календаре привычки")}
          </p>
        )}
      </Row>
      <Row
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
        <div className="flex flex-wrap gap-2 pb-3">
          {[null, ...TERMS].map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={term === days}
              onClick={() => {
                onChange(start, days ? addDays(start, days - 1) : null);
                setOpen(null);
              }}
              className={`btn btn-sm ${term === days ? "bg-primary/25" : ""}`}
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
      </Row>
    </section>
  );
}

function Row({
  icon,
  title,
  value,
  open,
  onToggle,
  children,
}: {
  icon: string;
  title: string;
  value: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex min-h-11 items-center gap-2">
        <Icon path={icon} className="size-4.5 text-muted" />
        <span className="flex-1 font-semibold">{title}</span>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${title}: ${value}`}
          onClick={onToggle}
          className="btn btn-sm tabular-nums"
        >
          {value}
        </button>
      </div>
      <Unfold show={open}>
        <div className="pt-2 pb-3">{children}</div>
      </Unfold>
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
