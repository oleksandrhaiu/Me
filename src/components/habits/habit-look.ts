import type { CSSProperties } from "react";
import { t } from "@/lib/i18n";
import type { Part } from "@/lib/rules/habit-part";
import { listColorCss, type ListColor } from "@/lib/rules/list-color";

/** Свой цвет привычки: внутри этого блока им красится всё, что «сделано». Без него — цвет темы. */
export const habitTint = (color?: ListColor | null): CSSProperties | undefined =>
  color ? ({ "--color-done": listColorCss(color) } as CSSProperties) : undefined;

export function partLabel(part: Part | null): string {
  if (part === "morning") return t("Утро");
  if (part === "day") return t("День");
  if (part === "evening") return t("Вечер");
  return t("Любое время");
}
