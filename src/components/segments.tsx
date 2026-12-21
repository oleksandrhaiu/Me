"use client";

import { Highlight } from "./highlight";

/** Переключатель из нескольких вариантов с переезжающей подсветкой. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
  pill = false,
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
  /** Круглая капсула: подсветка и кнопки внутри тоже круглые, углы вложены ровно. */
  pill?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative flex gap-1 bg-white/5 p-1 ${pill ? "rounded-full" : "rounded-control"} ${className}`}
    >
      <Highlight className={`${pill ? "rounded-full" : "rounded-lg"} bg-primary`} />
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={value === option.key}
          data-active={value === option.key}
          onClick={() => onChange(option.key)}
          className={`relative flex-1 ${pill ? "rounded-full" : "rounded-lg"} px-4 py-1.5 text-sm font-bold whitespace-nowrap text-muted transition-colors hover:text-foreground aria-pressed:text-background`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
