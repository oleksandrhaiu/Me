import { findGame } from "@/lib/games";

export function GameIcon({ name, className = "size-11" }: { name: string; className?: string }) {
  const { color, icon } = findGame(name);
  return (
    <span
      aria-hidden
      style={{ backgroundColor: color }}
      className={`grid shrink-0 place-items-center rounded-xl text-white ${className}`}
    >
      {icon ? (
        <svg viewBox="0 0 24 24" className="size-3/5" fill="currentColor">
          <path d={icon} />
        </svg>
      ) : (
        <span className="text-lg font-bold">{name.slice(0, 1).toUpperCase()}</span>
      )}
    </span>
  );
}
