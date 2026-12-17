import { PlotTitle, TONES } from "@/components/chart";
import { GameIcon } from "@/components/game-icon";
import { formatDuration } from "@/components/today/format";
import { weekAdvice, type WeekReview as Week } from "@/lib/rules/week";

export function WeekReview({ week }: { week: Week }) {
  const advice = weekAdvice(week);
  const totals = [
    { name: "Фокус", minutes: week.focusMinutes, before: week.focusBefore, tone: "primary" },
    { name: "Игры", minutes: week.playedMinutes, before: week.playedBefore, tone: "glow" },
  ] as const;

  return (
    <section aria-label="Итоги недели" className="flex flex-col gap-5">
      <PlotTitle title="Эта неделя" />
      <div className="grid grid-cols-2 gap-3">
        {totals.map(({ name, minutes, before, tone }) => (
          <div key={name}>
            <p className="flex items-center gap-2 text-sm text-muted">
              <span aria-hidden className={`size-2.5 rounded-sm ${TONES[tone]}`} />
              {name}
            </p>
            <p className="mt-1 text-3xl leading-tight font-extrabold tabular-nums">
              {formatDuration(minutes)}
            </p>
            <p className="text-xs text-muted">прошлая {formatDuration(before)}</p>
          </div>
        ))}
      </div>

      {week.games.length > 0 && (
        <ul className="flex flex-col gap-2">
          {week.games.map(({ name, minutes }) => (
            <li key={name} className="flex items-center gap-3">
              <GameIcon name={name} className="size-8" />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className="font-bold tabular-nums">{formatDuration(minutes)}</span>
            </li>
          ))}
        </ul>
      )}

      {advice.length > 0 && (
        <div className="flex flex-col gap-1.5 text-sm">
          {advice.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      )}
    </section>
  );
}
