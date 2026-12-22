/** Полоса двигается сдвигом, а не шириной: браузеру не нужно пересчитывать страницу. */
export function ProgressBar({
  label,
  value,
  className = "bg-success",
}: {
  label: string;
  /** От 0 до 1. */
  value: number;
  className?: string;
}) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 overflow-hidden rounded-full bg-foreground/8"
    >
      <div
        style={{ transform: `translateX(${percent - 100}%)` }}
        className={`h-full rounded-full transition-transform duration-500 ease-out ${className}`}
      />
    </div>
  );
}
