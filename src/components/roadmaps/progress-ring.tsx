/** Кольцо прогресса: сколько блоков карты изучено. */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const percent = total ? Math.floor((done / total) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label="Изучено"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${done} из ${total}`}
      className="relative grid size-24 shrink-0 place-items-center"
    >
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full -rotate-90"
        fill="none"
        strokeWidth="9"
      >
        <circle cx="50" cy="50" r="45" className="stroke-white/8" />
        {percent > 0 && (
          <circle
            cx="50"
            cy="50"
            r="45"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - percent}
            className="stroke-success transition-[stroke-dashoffset] duration-500 ease-out"
          />
        )}
      </svg>
      <span className="text-2xl font-extrabold">
        {percent}
        <span className="text-sm text-muted">%</span>
      </span>
    </div>
  );
}
