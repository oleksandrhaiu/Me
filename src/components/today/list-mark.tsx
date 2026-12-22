import { LIST_COLORS, type ListColor } from "@/lib/rules/list-color";

/** Список — три строки разной длины, папка — контур папки. Без эмодзи: одинаково везде. */
const SHAPES = {
  list: "M3 4.5h10M3 8h10M3 11.5h6",
  folder: "M2.5 5a1 1 0 0 1 1-1h2.8l1.4 1.5h4.8a1 1 0 0 1 1 1V11.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z",
} as const;

export function ListMark({
  kind = "list",
  color,
  className = "size-4.5",
}: {
  kind?: keyof typeof SHAPES;
  color: ListColor | null;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={
        // На белом те же цвета темнее: сколько подмешать, решает тема. Спокойные наборы ещё и приглушают.
        color
          ? {
              color: `color-mix(in oklab, color-mix(in oklab, ${LIST_COLORS[color]}, var(--color-foreground) var(--list-ink, 0%)), var(--color-muted) var(--list-mute, 0%))`,
            }
          : undefined
      }
      className={`shrink-0 ${color ? "" : "text-muted"} ${className}`}
    >
      <path d={SHAPES[kind]} />
    </svg>
  );
}
