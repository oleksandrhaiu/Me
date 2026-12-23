"use client";

import type { ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Unfold } from "@/components/unfold";

/** Строки формы на общей подложке. Она темнее окна и в светлой теме, и в тёмной. */
export function FormGroup({ children }: { children: ReactNode }) {
  return <div className="rounded-card bg-foreground/4 p-1">{children}</div>;
}

/** Строка формы: слева что, справа что выбрано. Нажал — выбор раскрывается под ней. */
export function FormRow({
  icon,
  title,
  value,
  wrong = false,
  open,
  onToggle,
  children,
}: {
  icon: string;
  title: string;
  value: string;
  /** Так сохранить нельзя: видно и у свёрнутой строки. */
  wrong?: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="row-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex min-h-13 w-full items-center gap-3 rounded-control px-3 text-left transition-colors hover:bg-foreground/5"
      >
        <Icon
          path={icon}
          className={`size-4.5 transition-colors ${open ? "text-primary" : "text-muted"}`}
        />
        <span className="shrink-0 font-semibold">{title}</span>
        <span
          className={`min-w-0 flex-1 truncate text-right text-sm tabular-nums ${wrong ? "text-danger" : "text-muted"}`}
        >
          {value}
        </span>
        <Icon
          path={ICONS.next}
          className={`-ml-1.5 size-3 text-muted transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`}
        />
      </button>
      <Unfold show={open}>
        <div className="flex flex-col gap-3 px-3 pt-1 pb-4">{children}</div>
      </Unfold>
    </div>
  );
}

/** Готовый вариант: единица или срок. Тихая капсула, выбранная — цветом темы. */
export const PILL =
  "min-h-9 rounded-full bg-foreground/5 px-3.5 text-sm font-semibold text-muted transition-colors hover:bg-foreground/10 hover:text-foreground aria-pressed:bg-primary/20 aria-pressed:text-foreground pointer-coarse:min-h-11";

/** Выбор из двух–четырёх вариантов внутри строки: тихие плитки, выбранная — цветом темы. */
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
