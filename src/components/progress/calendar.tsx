import Link from "next/link";
import { dayColor, monthGrid, shiftMonth, type ClosedDay, type DayColor } from "@/lib/rules/progress";

const COLORS: Record<DayColor, { label: string; cell: string }> = {
  green: { label: "Идеальный день", cell: "bg-success text-background" },
  yellow: { label: "Частично", cell: "bg-amber text-background" },
  red: { label: "Срыв", cell: "bg-danger text-background" },
  gray: { label: "Отдых", cell: "bg-white/20 text-foreground" },
};

const ARROW = "btn grid size-10 place-items-center p-0 text-lg";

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
    <section aria-label="Календарь дисциплины" className="card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/progress?month=${shiftMonth(month, -1)}`}
          scroll={false}
          aria-label="Предыдущий месяц"
          className={ARROW}
        >
          ‹
        </Link>
        <h2 className="text-lg font-bold first-letter:uppercase">{title}</h2>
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
          <span className="size-10" />
        )}
      </div>

      <div aria-hidden className="grid grid-cols-7 gap-1.5 text-center text-xs font-bold text-muted">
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
              className={`grid aspect-square place-items-center rounded-xl font-mono text-sm font-bold tabular-nums transition-transform duration-150 hover:scale-110 ${
                color ? color.cell : "text-muted"
              } ${date === today ? "ring-2 ring-primary" : ""}`}
            >
              {number}
            </li>
          );
        })}
      </ol>

      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-muted">
        {Object.values(COLORS).map(({ label, cell }) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden className={`size-3 rounded-full ${cell}`} />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
