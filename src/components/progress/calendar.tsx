import { Plot, TONES } from "@/components/chart";
import Link from "next/link";
import {
  dayColor,
  monthGrid,
  shiftMonth,
  type ClosedDay,
  type DayColor,
} from "@/lib/rules/progress";

const COLORS: Record<DayColor, { label: string; cell: string }> = {
  green: { label: "Хороший день", cell: TONES.success },
  yellow: { label: "Частично", cell: TONES.amber },
  red: { label: "Мимо", cell: TONES.danger },
  gray: { label: "Отдых", cell: TONES.muted },
};

const ARROW =
  "grid size-9 place-items-center rounded-lg text-xl text-muted transition-colors hover:bg-white/7 hover:text-foreground";

export function Calendar({
  month,
  today,
  days,
}: {
  month: string;
  today: string;
  days: (ClosedDay & { day_date: string })[];
}) {
  const byDate = new Map(days.map((day) => [day.day_date, day]));
  const title = new Intl.DateTimeFormat("ru", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T00:00:00Z`));

  return (
    <section aria-label="Календарь" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/progress?month=${shiftMonth(month, -1)}`}
          scroll={false}
          aria-label="Предыдущий месяц"
          className={ARROW}
        >
          ‹
        </Link>
        <h2 className="font-bold first-letter:uppercase">{title}</h2>
        {month < today.slice(0, 7) ? (
          <Link
            href={`/progress?month=${shiftMonth(month, 1)}`}
            scroll={false}
            aria-label="Следующий месяц"
            className={ARROW}
          >
            ›
          </Link>
        ) : (
          <span className="size-9" />
        )}
      </div>

      <Plot className="flex flex-col gap-2.5 max-sm:p-3">
        <div aria-hidden className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {monthGrid(month).map((date, index) => {
            if (!date) return <li key={`empty-${index}`} aria-hidden />;
            const day = byDate.get(date);
            const color = day && COLORS[dayColor(day)];
            const number = Number(date.slice(8));
            return (
              <li
                key={date}
                aria-current={date === today ? "date" : undefined}
                aria-label={color ? `${number}: ${color.label}` : undefined}
                title={color?.label}
                className={`grid aspect-square place-items-center rounded-lg text-sm font-bold tabular-nums transition-[filter] duration-150 hover:brightness-125 ${
                  color ? color.cell : "text-muted"
                } ${date === today ? "ring-2 ring-glow" : ""}`}
              >
                {number}
              </li>
            );
          })}
        </ol>
      </Plot>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {Object.values(COLORS).map(({ label, cell }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden className={`size-2.5 rounded-sm ${cell}`} />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
