import type { ReactNode } from "react";

/** Цвета блоков на шкале дня: приглушённая заливка, по которой читается белый текст. */
export const TONES = {
  primary: "bg-[color-mix(in_srgb,var(--color-primary)_42%,var(--color-rail))]",
  muted: "bg-[color-mix(in_srgb,var(--color-muted)_22%,var(--color-rail))]",
};
/** Цвета столбцов. Один цвет — один смысл: фокус и сон лиловые, игры и недосып тёплые. */
export const CAPS = {
  primary: "bg-linear-to-b from-primary to-[#6f7dff]",
  glow: "bg-linear-to-b from-amber to-glow",
};

export const TICK = "font-mono text-xs text-muted/80 tabular-nums";
export const GRID_LINE = "rgb(250 248 245 / 0.1)";

export function PlotTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3">
      <h2 className="font-bold">{title}</h2>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Подписи к цветам. */
export function Legend({ items }: { items: [color: string, text: string][] }) {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map(([color, text]) => (
        <span key={text} className="flex items-center gap-1.5">
          <span aria-hidden className={`size-2 rounded-full ${color}`} />
          {text}
        </span>
      ))}
    </p>
  );
}

export interface Capsule {
  key: string;
  label: string;
  /** Полное описание столбца: подсказка при наведении и текст для скринридера. */
  title: string;
  current?: boolean;
  /** Верх и низ в долях высоты. */
  bars: { key: string; top: number; bottom: number; color: string }[];
}

/** Тонкие столбцы-капсулы на лёгкой сетке. Нажатие на столбец показывает его подробно. */
export function Capsules({
  label,
  columns,
  ticks,
  height,
  selected,
  onSelect,
}: {
  label: string;
  columns: Capsule[];
  ticks: { at: number; label: string }[];
  height: number;
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  return (
    <div className="relative" role="group" aria-label={label}>
      <div aria-hidden className="absolute inset-x-0 top-0" style={{ height }}>
        {ticks.map((tick) => (
          <div
            key={tick.label}
            style={{ top: `${tick.at * 100}%` }}
            className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2"
          >
            <span className="h-px flex-1 border-t border-dashed border-white/10" />
            <span className={`w-9 shrink-0 whitespace-nowrap ${TICK}`}>{tick.label}</span>
          </div>
        ))}
      </div>
      <div className="relative mr-11 flex">
        {columns.map(({ key, label: name, title, current, bars }) => (
          <button
            key={key}
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={selected === key}
            onClick={() => onSelect(selected === key ? null : key)}
            className="group flex min-w-0 flex-1 flex-col items-center gap-2.5 rounded-control pb-1.5 transition-colors hover:bg-white/4 aria-pressed:bg-white/7"
          >
            <span className="flex w-full justify-center gap-1" style={{ height }}>
              {bars.map(({ key: bar, top, bottom, color }) => (
                <span key={bar} className="relative w-2.5 sm:w-3">
                  <span
                    style={{ top: `${top * 100}%`, height: `${(bottom - top) * 100}%` }}
                    className={`absolute inset-x-0 min-h-2.5 -translate-y-px rounded-full transition-opacity ${color} ${
                      selected !== null && selected !== key ? "opacity-40" : ""
                    }`}
                  />
                </span>
              ))}
            </span>
            <span
              className={`text-xs whitespace-nowrap ${current ? "font-bold text-foreground" : "text-muted"}`}
            >
              {name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
