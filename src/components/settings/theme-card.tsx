"use client";

import { findTheme, type Theme, themeVars } from "@/lib/rules/appearance";
import { THEME_NAMES } from "./theme-names";

/** Тема на своей карточке: её фон, поверхность и акцент. Переменные те же, что у экрана. */
export function ThemeCard({
  theme,
  on,
  onPick,
}: {
  theme: Theme;
  on: boolean;
  onPick: () => void;
}) {
  const spec = findTheme(theme);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className="group/theme flex flex-col gap-1.5 text-left"
    >
      <span
        aria-hidden
        style={{ ...themeVars(spec), backgroundColor: spec.background }}
        className={`flex h-18 w-full flex-col justify-end gap-1.5 rounded-xl p-2.5 transition-shadow ${
          on
            ? "ring-2 ring-foreground"
            : "ring-1 ring-foreground/12 group-hover/theme:ring-foreground/30"
        }`}
      >
        <span className="flex items-center gap-1.5 rounded-lg bg-raised p-1.5">
          <span className="size-2.5 shrink-0 rounded-full border-[1.5px] border-primary" />
          <span className="h-1 w-10 rounded-full bg-muted/60" />
          <span className="ml-auto h-3 w-6 rounded-md bg-primary" />
        </span>
      </span>
      <span className={`px-0.5 text-sm font-semibold ${on ? "" : "text-muted"}`}>
        {THEME_NAMES[theme]()}
      </span>
    </button>
  );
}
