"use client";

import type { ReactNode } from "react";
import { Highlight } from "@/components/highlight";

/**
 * Строка формы внутри group-card, как в настройках: название слева, выбор справа. Не влезло рядом — выбор
 * уходит ниже во всю ширину. Всё, что раскрывается от выбора, — под ними (children).
 */
export function Field({
  title,
  control,
  children,
}: {
  title: string;
  control: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section aria-label={title} className="row-line flex flex-col gap-2 px-3 py-2">
      <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1.5">
        <h3 className="flex-1 text-sm font-semibold whitespace-nowrap">{title}</h3>
        {control}
      </div>
      {children}
    </section>
  );
}

/** Готовый вариант: единица или срок. Тихая капсула, выбранная — цветом темы. */
export const PILL =
  "h-8 rounded-full bg-foreground/5 px-3 text-sm font-semibold text-muted transition-colors hover:bg-foreground/10 hover:text-foreground aria-pressed:bg-primary/20 aria-pressed:text-foreground pointer-coarse:h-10";

/** Выбор из двух–четырёх вариантов: одна низкая капсула, подсветка переезжает. */
export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
  wide = false,
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  /** Во всю ширину карточки: выбор стоит под названием. */
  wide?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`relative flex rounded-full bg-foreground/5 p-0.5 ${wide ? "w-full" : ""}`}
    >
      <Highlight className="rounded-full bg-primary/25" />
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.key === value}
          data-active={option.key === value}
          onClick={() => onChange(option.key)}
          className="relative h-8 flex-auto rounded-full px-3 text-sm font-semibold whitespace-nowrap text-muted transition-colors hover:text-foreground aria-pressed:text-foreground pointer-coarse:h-10"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
