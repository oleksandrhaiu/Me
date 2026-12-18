"use client";

import { t } from "@/lib/i18n";
import { formatDuration, parseDuration } from "@/lib/rules/duration";

/** Поле времени: принимает «90мин», «1,5ч», «1:30» и при уходе показывает «1 ч 30 мин». */
export function DurationInput({
  name,
  defaultMinutes,
  onMinutes,
  label,
  className = "field",
}: {
  name?: string;
  defaultMinutes: number;
  onMinutes?: (minutes: number | null) => void;
  label?: string;
  className?: string;
}) {
  return (
    <input
      name={name}
      aria-label={label}
      defaultValue={formatDuration(defaultMinutes)}
      autoComplete="off"
      required
      onChange={(event) => {
        const minutes = parseDuration(event.target.value);
        event.target.setCustomValidity(
          minutes === null ? t("Например: 90 мин, 1,5 ч или 1 ч 30 мин") : "",
        );
        onMinutes?.(minutes);
      }}
      onBlur={(event) => {
        const minutes = parseDuration(event.target.value);
        if (minutes !== null) event.target.value = formatDuration(minutes);
      }}
      className={className}
    />
  );
}
