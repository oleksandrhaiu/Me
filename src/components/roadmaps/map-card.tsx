import type { ReactNode } from "react";

/** Свет карточки: цвета сфер и магмы. Какой достанется карте, решает её название. */
const TONES = ["#9d6bff", "#ef6a2c", "#5b8cff", "#2fbf8f", "#e0559b"];

function toneOf(title: string) {
  let sum = 0;
  for (const letter of title) sum = (sum * 35 + letter.codePointAt(0)!) % 9973;
  return TONES[sum % TONES.length];
}

/** Карточка карты: крупный значок, название, что дальше и этапы полоской. */
export function MapCard({
  title,
  emoji,
  note,
  stages,
  children,
}: {
  title: string;
  emoji: string | null;
  note: string;
  /** Изученная доля каждого этапа. */
  stages: number[];
  children?: ReactNode;
}) {
  const tone = toneOf(title);
  return (
    <span
      style={{
        background: `radial-gradient(90% 120% at 100% 0%, color-mix(in oklab, ${tone} 38%, transparent), transparent 70%), var(--color-surface)`,
      }}
      className="relative flex h-full min-h-48 flex-col overflow-hidden rounded-card p-5 ring-1 ring-white/8 transition-[translate,box-shadow] duration-300 ring-inset group-hover:-translate-y-1 group-hover:shadow-2xl group-hover:shadow-black/50"
    >
      <span
        aria-hidden
        className="absolute top-5 right-5 text-6xl leading-none transition-transform duration-500 ease-out group-hover:scale-110 group-hover:-rotate-6"
      >
        {emoji ?? "🗺️"}
      </span>
      <span className="mt-auto pt-20 text-2xl leading-tight font-extrabold break-words">
        {title}
      </span>
      <span className="mt-1 flex items-baseline justify-between gap-3 text-sm text-muted">
        <span className="truncate">{note}</span>
        {children}
      </span>
      <span aria-hidden className="mt-4 flex h-1.5 gap-1">
        {stages.map((part, index) => (
          <span key={index} className="flex-1 overflow-hidden rounded-full bg-white/12">
            <span
              style={{ width: `${part * 100}%` }}
              className="block h-full rounded-full bg-success"
            />
          </span>
        ))}
      </span>
    </span>
  );
}
