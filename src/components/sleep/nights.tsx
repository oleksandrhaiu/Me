import { Columns, PlotTitle, StackedDuration, TONES, type Column } from "@/components/chart";
import { formatDuration } from "@/components/today/format";
import { minutesBetween, nightsAdvice, type Night, type SleepSchedule } from "@/lib/rules/schedule";
import { addDays, isWeekend } from "@/lib/rules/time";

const FROM = "20:00";
const HOURS = 16;
const DAYS = 7;
const HOUR_PX = 25;
const TICKS = Array.from({ length: HOURS / 2 + 1 }, (_, index) => ({
  at: (index * 2) / HOURS,
  label: `${String((20 + index * 2) % 24).padStart(2, "0")}:00`,
}));

const place = (bed: string, wake: string) => {
  const top = Math.min(1, minutesBetween(FROM, bed) / (HOURS * 60));
  return { top, bottom: Math.min(1, top + minutesBetween(bed, wake) / (HOURS * 60)) };
};
const weekday = (day: string) =>
  new Intl.DateTimeFormat("ru", { timeZone: "UTC", weekday: "short" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** Семь ночей на одной шкале: видно и длительность, и ровный ли ритм. */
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
  const full = days.flatMap((day) => byDay.get(day)?.minutes ?? []);
  const average = full.length
    ? Math.round(full.reduce((sum, minutes) => sum + minutes, 0) / full.length)
    : null;

  const columns = days.map((day): Column => {
    const night = byDay.get(day);
    const plan = isWeekend(day) ? schedule.weekend : schedule.weekday;
    const slept = night?.bed && night.wake && night.minutes !== null;
    const label = weekday(day);
    return {
      key: day,
      label,
      current: day === today,
      title: slept
        ? `${label}: ${night.bed} – ${night.wake}, ${formatDuration(night.minutes!)}`
        : `${label}: не отмечено`,
      ghost: place(plan.bed, plan.wake),
      ...(slept && {
        bar: {
          ...place(night.bed!, night.wake!),
          tone: night.minutes! >= schedule.goalMinutes ? "primary" : "amber",
        },
        text: <StackedDuration minutes={night.minutes!} />,
      }),
    };
  });

  return (
    <section aria-label="Последние ночи" className="flex min-w-0 flex-col gap-3">
      <PlotTitle title="Неделя">
        {average !== null && (
          <>
            в среднем <span className="font-bold text-foreground">{formatDuration(average)}</span>
            {" · "}
          </>
        )}
        цель {formatDuration(schedule.goalMinutes)}
      </PlotTitle>
      <Columns label="Ночи по дням" columns={columns} ticks={TICKS} height={HOURS * HOUR_PX} />
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {[
          [TONES.primary, "цель есть"],
          [TONES.amber, "меньше цели"],
          ["bg-white/10", "по графику"],
        ].map(([color, text]) => (
          <span key={text} className="flex items-center gap-1.5">
            <span aria-hidden className={`size-2.5 rounded-sm ${color}`} />
            {text}
          </span>
        ))}
      </p>
      <p className="text-sm">{nightsAdvice(nights, schedule.goalMinutes)}</p>
    </section>
  );
}
