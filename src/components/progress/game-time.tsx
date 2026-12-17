import { Columns, PlotTitle, StackedDuration } from "@/components/chart";
import { formatDuration } from "@/components/today/format";

const LINES = 4;
/** Место над самым высоким столбцом под его подпись. */
const HEADROOM = 1.2;

const date = (day: string) => new Date(`${day}T00:00:00Z`);
const format = new Intl.DateTimeFormat("ru", { timeZone: "UTC", day: "numeric", month: "short" });

const label = new Intl.DateTimeFormat("ru", { timeZone: "UTC", day: "numeric", month: "2-digit" });

/** Шаг сетки: целые часы, чтобы подписи были короткими. */
const hourStep = (minutes: number) => Math.max(60, Math.ceil(minutes / 60 / LINES) * 60);

/** Игры по неделям, старые слева. */
export function GameTime({ weeks }: { weeks: { start: string; end: string; minutes: number }[] }) {
  const longest = Math.max(0, ...weeks.map(({ minutes }) => minutes));
  const step = hourStep(longest);
  const lines = Math.max(1, Math.ceil(longest / step));
  const top = Math.max(lines * step, longest * HEADROOM);
  const at = (minutes: number) => 1 - minutes / top;

  return (
    <section aria-label="Игровое время" className="flex min-w-0 flex-col gap-3">
      <PlotTitle title="Игры по неделям" />
      <Columns
        label="Игровое время по неделям"
        height={208}
        ticks={Array.from({ length: lines + 1 }, (_, index) => ({
          at: at(index * step),
          label: index === 0 ? "0" : formatDuration(index * step),
        }))}
        columns={weeks
          .toSorted((a, b) => a.start.localeCompare(b.start))
          .map(({ start, end, minutes }, index) => ({
            key: start,
            label: label.format(date(start)),
            title: `${format.formatRange(date(start), date(end))}: ${formatDuration(minutes)}`,
            current: index === weeks.length - 1,
            bar: { top: at(minutes), bottom: 1, tone: "glow" },
            text: minutes > 0 && <StackedDuration minutes={minutes} />,
            above: true,
          }))}
      />
    </section>
  );
}
