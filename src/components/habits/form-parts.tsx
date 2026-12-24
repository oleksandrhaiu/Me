"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icon";

/** Часть формы: тихое название и сразу сам выбор под ним, раскрывать ничего не нужно. */
export function Field({
  title,
  aside,
  children,
}: {
  title: string;
  /** Справа от названия: то, что стоит сказать словами. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2.5">
      <h3 className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold text-muted">{title}</span>
        {aside}
      </h3>
      {children}
    </section>
  );
}

/** Готовый вариант: единица или срок. Тихая капсула, выбранная — цветом темы. */
export const PILL =
  "min-h-9 rounded-full bg-foreground/5 px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-foreground/10 hover:text-foreground aria-pressed:bg-primary/20 aria-pressed:text-foreground pointer-coarse:min-h-11";

/** Выбор из двух–четырёх вариантов в ряд: тихие плитки, выбранная — цветом темы. */
export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { key: T; label: string; icon?: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1.5">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === value}
          onClick={() => onChange(option.key)}
          className={`flex flex-col items-center justify-center gap-1.5 rounded-control px-1 text-center text-sm leading-tight font-semibold transition-colors ${
            option.icon ? "min-h-16" : "min-h-11"
          } ${
            option.key === value
              ? "bg-primary/20 text-foreground"
              : "bg-foreground/4 text-muted hover:bg-foreground/8 hover:text-foreground"
          }`}
        >
          {option.icon && (
            <Icon
              path={option.icon}
              className={`size-4.5 ${option.key === value ? "text-primary" : ""}`}
            />
          )}
          {option.label}
        </button>
      ))}
    </div>
  );
}
