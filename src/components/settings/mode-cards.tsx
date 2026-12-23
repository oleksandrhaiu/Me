"use client";

import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import type { PointsMode } from "@/lib/rules/prefs";

const MODES: {
  key: PointsMode;
  icon: keyof typeof ICONS;
  title: () => string;
  text: () => string;
}[] = [
  {
    key: "points",
    icon: "star",
    title: () => t("Очки и игры"),
    text: () => t("Задачи, фокус и привычки дают очки, очки открывают игры"),
  },
  {
    key: "score",
    icon: "focus",
    title: () => t("Очки без игр"),
    text: () => t("Очки, цель дня и стрик как обычно. Раздела игр нет"),
  },
  {
    key: "tracker",
    icon: "gamepad",
    title: () => t("Только учёт игр"),
    text: () => t("Очков нет, игры открыты. Видно, сколько играешь"),
  },
  {
    key: "tasks",
    icon: "check",
    title: () => t("Без очков и игр"),
    text: () => t("Только задачи, фокус, привычки и сон"),
  },
];

/** Режимы очков карточками: в настройках и на знакомстве. */
export function ModeCards({
  value,
  onChange,
  className = "",
}: {
  value: PointsMode;
  onChange: (mode: PointsMode) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={t("Режим")} className={`grid gap-2 ${className}`}>
      {MODES.map(({ key, icon, title, text }) => {
        const on = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => !on && onChange(key)}
            className={`flex flex-col items-start gap-2 rounded-card p-4 text-left transition-colors ${
              on ? "bg-primary/15 ring-1 ring-primary/60" : "bg-tile hover:bg-foreground/8"
            }`}
          >
            <Icon path={ICONS[icon]} className={`size-5 ${on ? "text-primary" : "text-muted"}`} />
            <span className="font-bold">{title()}</span>
            <span className="text-sm text-muted">{text()}</span>
          </button>
        );
      })}
    </div>
  );
}
