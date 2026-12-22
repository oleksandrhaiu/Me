/** Свет падает слева сверху: там кольцо белое, дальше цвета идут как в глории, от синего к красному. */
const COLORS: [offset: number, color: string][] = [
  [0.28, "var(--glory-white, #fffaf0)"],
  [0.44, "var(--glory-pale, #cfe2fa)"],
  [0.58, "#78aef0"],
  [0.7, "#86cfc2"],
  [0.8, "#f5dd98"],
  [0.9, "#f19b70"],
  [1, "#d65f6a"],
];

/**
 * Знак: глория — радужное кольцо, которое видно на облаке вокруг своей тени. В названии она
 * стоит буквой «o». Те же цвета и размеры у заставки (globals.css). У иконок знак свой (public/icons/mark.svg).
 */
export function Glory({
  id,
  className,
}: {
  /** У каждого знака на странице свой: по нему кольцо находит свои цвета. */
  id: string;
  className?: string;
}) {
  return (
    <svg aria-hidden viewBox="0 0 170 170" fill="none" className={className}>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="61" cy="57" r="128">
        {COLORS.map(([offset, color]) => (
          <stop key={offset} offset={offset} style={{ stopColor: color }} />
        ))}
      </radialGradient>
      <circle cx="85" cy="85" r="62.5" stroke={`url(#${id})`} strokeWidth="45" />
    </svg>
  );
}
