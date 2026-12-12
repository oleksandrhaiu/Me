import { formatDuration } from "@/components/today/format";

function formatRange(start: string, end: string): string {
  const format = new Intl.DateTimeFormat("ru", { timeZone: "UTC", day: "numeric", month: "short" });
  return format.formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`));
}

export function GameTime({
  weeks,
}: {
  weeks: { start: string; end: string; minutes: number }[];
}) {
  return (
    <section aria-label="Игровое время" className="card flex flex-col gap-3 p-6">
      <h2 className="text-lg font-bold">Игровое время</h2>
      <ul className="flex flex-col gap-2">
        {weeks.map(({ start, end, minutes }) => (
          <li key={start} className="flex items-baseline justify-between gap-4">
            <span className="text-muted">{formatRange(start, end)}</span>
            <span className="font-mono font-bold tabular-nums">{formatDuration(minutes)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
