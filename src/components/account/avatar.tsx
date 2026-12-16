export function Avatar({ letter, className = "" }: { letter: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-primary/25 font-bold text-foreground uppercase ${className}`}
    >
      {letter.slice(0, 1)}
    </span>
  );
}
