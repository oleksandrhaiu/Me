"use client";

import { t } from "@/lib/i18n";
import { LIST_COLOR_KEYS, LIST_COLORS, type ListColor } from "@/lib/rules/list-color";

/** Цвет списка, папки или привычки: восемь кружков и «без цвета». Выбранный — с кольцом. */
export function ColorPicker({
  value,
  onChange,
}: {
  value: ListColor | null;
  onChange: (color: ListColor | null) => void;
}) {
  const options: (ListColor | null)[] = [null, ...LIST_COLOR_KEYS];
  return (
    <div role="radiogroup" aria-label={t("Цвет")} className="grid grid-cols-9 justify-items-center">
      {options.map((key) => (
        <button
          key={key ?? "none"}
          type="button"
          role="radio"
          aria-checked={value === key}
          aria-label={key ?? t("Без цвета")}
          title={key ? undefined : t("Без цвета")}
          onClick={() => onChange(key)}
          className="grid aspect-square w-full max-w-10 place-items-center rounded-full transition-colors hover:bg-foreground/8"
        >
          <span
            style={key ? { background: LIST_COLORS[key] } : undefined}
            className={`size-5 rounded-full ${key ? "" : "border-2 border-foreground/25"} ${
              value === key ? "ring-2 ring-foreground ring-offset-2 ring-offset-raised" : ""
            }`}
          />
        </button>
      ))}
    </div>
  );
}
