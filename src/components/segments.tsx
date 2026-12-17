"use client";

import { Highlight } from "./highlight";

/** Переключатель из нескольких вариантов с переезжающей подсветкой. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative flex gap-1 rounded-control bg-white/5 p-1 ${className}`}
    >
      <Highlight className="rounded-lg bg-primary" />
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={value === option.key}
          data-active={value === option.key}
          onClick={() => onChange(option.key)}
          className="relative flex-1 rounded-lg px-4 py-1.5 text-sm font-bold whitespace-nowrap text-muted transition-colors hover:text-foreground aria-pressed:text-background"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
