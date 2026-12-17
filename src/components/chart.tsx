import type { CSSProperties, ReactNode } from "react";
import { formatDuration } from "@/lib/rules/duration";

/** Цвета блоков на всех графиках: приглушённая заливка, по которой читается белый текст. */
export const TONES = {
  primary: "bg-[color-mix(in_srgb,var(--color-primary)_42%,var(--color-rail))]",
  glow: "bg-[color-mix(in_srgb,var(--color-glow)_42%,var(--color-rail))]",
  success: "bg-[color-mix(in_srgb,var(--color-success)_38%,var(--color-rail))]",
  amber: "bg-[color-mix(in_srgb,var(--color-amber)_38%,var(--color-rail))]",
  danger: "bg-[color-mix(in_srgb,var(--color-danger)_42%,var(--color-rail))]",
  muted: "bg-[color-mix(in_srgb,var(--color-muted)_22%,var(--color-rail))]",
};
export type Tone = keyof typeof TONES;

/** Подпись оси. */
export const TICK = "font-mono text-xs text-muted/80 tabular-nums";
export const GRID_LINE = "rgb(250 248 245 / 0.1)";

/** Тёмная подложка графика с одинаковыми отступами. */
export function Plot({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card bg-rail/60 p-4 ${className}`}>{children}</div>;
}

export function PlotTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3">
      <h2 className="font-bold">{title}</h2>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Часы и минуты на двух строках: столбец узкий. */
export function StackedDuration({ minutes }: { minutes: number }) {
  const rest = minutes % 60;
  return (
    <>
      {minutes >= 60 && (
        <span className="block whitespace-nowrap">{formatDuration(minutes - rest)}</span>
      )}
      {(rest > 0 || minutes < 60) && (
        <span className="block whitespace-nowrap">{formatDuration(rest)}</span>
      )}
    </>
  );
}

export interface Column {
  key: string;
  label: string;
  /** Полное описание столбца: подсказка при наведении и текст для скринридера. */
  title: string;
  current?: boolean;
  /** Блок от верхнего до нижнего края, в долях высоты. */
  bar?: { top: number; bottom: number; tone: Tone };
  /** Бледный блок позади: план. */
  ghost?: { top: number; bottom: number };
  /** Подпись внутри блока или над ним. */
  text?: ReactNode;
  above?: boolean;
}

const box = (top: number, bottom: number): CSSProperties => ({
  top: `${top * 100}%`,
  height: `${Math.max(0, bottom - top) * 100}%`,
});

/** Столбцы на общей шкале. Тот же вид, что у дня в фокусе. */
export function Columns({
  label,
  columns,
  ticks,
  height,
}: {
  label: string;
  columns: Column[];
  ticks: { at: number; label: string }[];
  height: number;
}) {
  return (
    <Plot className="max-sm:p-3">
      <div className="relative mt-2" style={{ height }}>
        {ticks.map((tick) => (
          <div
            key={tick.label}
            aria-hidden
            style={{ top: `${tick.at * 100}%` }}
            className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2.5"
          >
            <span className={`w-10 shrink-0 text-right whitespace-nowrap ${TICK}`}>
              {tick.label}
            </span>
            <span style={{ background: GRID_LINE }} className="h-px flex-1" />
          </div>
        ))}
        <ol
          aria-label={label}
          className="absolute inset-y-0 right-0 left-12.5 flex gap-1 sm:gap-1.5"
        >
          {columns.map(({ key, title, bar, ghost, text, above }) => (
            <li key={key} title={title} className="group relative min-w-0 flex-1">
              <span className="sr-only">{title}</span>
              {ghost && (
                <span
                  aria-hidden
                  style={box(ghost.top, ghost.bottom)}
                  className="absolute inset-x-0 rounded-lg bg-white/5"
                />
              )}
              {bar && bar.bottom > bar.top && (
                <span
                  aria-hidden
                  style={box(bar.top, bar.bottom)}
                  className={`absolute inset-x-0 min-h-1 rounded-lg transition-[filter] group-hover:brightness-125 ${TONES[bar.tone]}`}
                />
              )}
              {bar && text && (
                <span
                  aria-hidden
                  style={
                    above
                      ? { bottom: `calc(${(1 - bar.top) * 100}% + 0.375rem)` }
                      : { top: `calc(${bar.top * 100}% + 0.5rem)` }
                  }
                  className="absolute inset-x-0 text-center text-[0.625rem] leading-tight font-bold tracking-tight tabular-nums sm:text-[0.6875rem]"
                >
                  {text}
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div aria-hidden className="mt-3 ml-12.5 flex gap-1 sm:gap-1.5">
        {columns.map((column) => (
          <span
            key={column.key}
            className={`min-w-0 flex-1 text-center text-xs whitespace-nowrap ${
              column.current ? "font-bold text-glow" : "text-muted"
            }`}
          >
            {column.label}
          </span>
        ))}
      </div>
    </Plot>
  );
}
