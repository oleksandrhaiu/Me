import Link from "next/link";
import { GameIcon } from "@/components/game-icon";
import { formatDuration } from "@/components/today/format";
import { MOTIVES } from "@/lib/rules/play";
import { weekAdvice, type WeekReview as Week } from "@/lib/rules/week";

export function WeekReview({ week }: { week: Week }) {
  const advice = weekAdvice(week);
  const totals = [
    { name: "Фокус", minutes: week.focusMinutes, before: week.focusBefore, tone: "text-primary" },
    { name: "Игры", minutes: week.playedMinutes, before: week.playedBefore, tone: "text-glow" },
  ];

  return (
    <section aria-label="Итоги недели" className="card flex flex-col gap-5 p-6">
      <h2 className="text-lg font-bold">Эта неделя</h2>
      <div className="grid grid-cols-2 gap-3">
        {totals.map(({ name, minutes, before, tone }) => (
          <div key={name} className="rounded-control bg-white/5 p-4">
            <p className="text-sm text-muted">{name}</p>
            <p className={`font-mono text-2xl font-bold tabular-nums ${tone}`}>
              {formatDuration(minutes)}
            </p>
            <p className="text-xs text-muted">вся прошлая {formatDuration(before)}</p>
          </div>
        ))}
      </div>

      {week.games.length > 0 && (
        <ul className="flex flex-col gap-2">
          {week.games.map(({ name, minutes }) => (
            <li key={name} className="flex items-center gap-3">
              <GameIcon name={name} className="size-8" />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <span className="font-mono font-bold tabular-nums">{formatDuration(minutes)}</span>
            </li>
          ))}
        </ul>
      )}

      {week.motives.length > 0 && (
        <div className="flex flex-col gap-2 text-sm">
          <h3 className="font-bold">Зачем играешь</h3>
          <ul className="flex flex-wrap gap-2">
            {week.motives.map(({ motive, count }) => (
              <li key={motive} className="rounded-full bg-white/7 px-3 py-1">
                {MOTIVES[motive]} <span className="font-mono text-muted">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="flex flex-col gap-1 text-sm text-muted">
        <li>
          Тянуло играть: {week.urges.total}, из них отпустило: {week.urges.resisted}
        </li>
        <li>
          Остановка вовремя: {week.stops.inTime} из {week.stops.total}
        </li>
      </ul>

      {advice.length > 0 && (
        <div className="flex flex-col gap-2 rounded-control bg-primary/10 p-4 text-sm">
          {advice.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      )}
      <Link href="/settings" className="self-start text-sm font-bold text-primary">
        Изменить лимит на следующую неделю
      </Link>
    </section>
  );
}
