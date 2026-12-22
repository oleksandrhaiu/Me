"use client";

import type { ReactNode } from "react";

/** Строка группы настроек с переключателем: название, пояснение мелко и он сам справа. */
export function Switch({
  label,
  note,
  checked,
  onChange,
  disabled = false,
}: {
  label: ReactNode;
  note?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`row-line flex min-h-14 cursor-pointer items-center gap-4 px-3 py-2 ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {note && <span className="mt-0.5 block text-sm text-muted">{note}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-6.5 w-11 shrink-0 rounded-full bg-foreground/12 transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary after:absolute after:top-0.75 after:left-0.75 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4.5 peer-checked:after:bg-background"
      />
    </label>
  );
}
