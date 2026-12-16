import { formatDuration, formatShortDay } from "@/components/today/format";
import { minutesBetween, nightsAdvice, type Night, type SleepSchedule } from "@/lib/rules/schedule";
import { addDays, isWeekend } from "@/lib/rules/time";

const FROM = "20:00";
const SPAN = 16 * 60;
const HOURS = ["20", "0", "4", "8", "12"];
const DAYS = 7;

const place = (bed: string, wake: string) => {
  const left = Math.min(SPAN, minutesBetween(FROM, bed));
  const width = Math.min(SPAN - left, minutesBetween(bed, wake));
  return { left: `${(left / SPAN) * 100}%`, width: `${(width / SPAN) * 100}%` };
};

/** Последние семь ночей на одной шкале: видно и длительность, и ровный ли ритм. */
export function Nights({
  nights,
  schedule,
  today,
}: {
  nights: Night[];
  schedule: SleepSchedule;
  today: string;
}) {
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index - DAYS + 1));
  const byDay = new Map(nights.map((night) => [night.day, night]));
  const week = days.flatMap((day) => byDay.get(day) ?? []);
  const full = week.filter((night) => night.minutes !== null);
  const average = full.length
    ? Math.round(full.reduce((sum, night) => sum + night.minutes!, 0) / full.length)
    : null;

  return (
    <section aria-label="Последние ночи" className="card flex flex-col gap-4 p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">Неделя</h2>
        <p className="text-sm text-muted">
          {average !== null && (
            <>
              в среднем{" "}
              <span className="font-mono font-bold text-foreground">{formatDuration(average)}</span>
              {" · "}
            </>
          )}
          цель {formatDuration(schedule.goalMinutes)}
        </p>
      </div>
      <ol className="flex flex-col gap-2">
        {days.map((day) => {
          const night = byDay.get(day);
          const plan = isWeekend(day) ? schedule.weekend : schedule.weekday;
          const enough = night?.minutes != null && night.minutes >= schedule.goalMinutes;
          return (
            <li key={day} className="flex items-center gap-3 text-sm">
              <span className="w-12 shrink-0 text-muted first-letter:uppercase">
                {day === today ? "Сегодня" : formatShortDay(day, today).split(",")[0]}
              </span>
              <span className="relative h-5 flex-1 overflow-hidden rounded-md bg-white/4">
                <span
                  aria-hidden
                  style={place(plan.bed, plan.wake)}
                  className="absolute inset-y-0 rounded-md bg-white/6"
                />
                {night?.bed && night.wake && (
                  <span
                    title={`${night.bed} – ${night.wake}`}
                    style={place(night.bed, night.wake)}
                    className={`absolute inset-y-1 rounded-sm ${enough ? "bg-success" : "bg-amber"}`}
                  />
                )}
              </span>
              <span className="w-14 shrink-0 text-right font-mono font-bold tabular-nums">
                {night?.minutes != null ? (
                  formatDuration(night.minutes)
                ) : (
                  <span className="font-normal text-muted">—</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <div aria-hidden className="mr-17 ml-15 flex justify-between font-mono text-xs text-muted">
        {HOURS.map((hour) => (
          <span key={hour}>{hour}</span>
        ))}
      </div>
      <p className="rounded-control bg-primary/10 px-4 py-3 text-sm">
        {nightsAdvice(nights, schedule.goalMinutes)}
      </p>
    </section>
  );
}
