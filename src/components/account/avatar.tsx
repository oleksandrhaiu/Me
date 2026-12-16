/** Эмодзи, если человек его выбрал, иначе первая буква имени. */
export function Avatar({
  person,
  className = "",
}: {
  person: { name: string; emoji: string | null };
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-primary/25 leading-none font-bold text-foreground uppercase ${className}`}
    >
      {person.emoji ?? ([...person.name][0] || "?")}
    </span>
  );
}
