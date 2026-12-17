/**
 * Тонкая рамка, по которой бежит свет. Родителю нужны relative и isolate, а содержимому —
 * непрозрачный фон: свет крутится под ним и виден только по краю.
 */
export function LightBorder({
  className = "",
  light = "",
}: {
  className?: string;
  /** Когда свет виден. По умолчанию всегда. */
  light?: string;
}) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute -inset-(--light-width) -z-20 overflow-hidden rounded-[inherit] [container-type:size] ${className}`}
    >
      <span
        className={`border-light absolute top-1/2 left-1/2 size-[max(142cqw,142cqh)] transition-opacity duration-300 ${light}`}
      />
    </span>
  );
}
