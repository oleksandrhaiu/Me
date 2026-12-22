"use client";

import { Segments } from "@/components/segments";
import { t } from "@/lib/i18n";
import { type Mode, modeOf, MODES, pairOf, type Theme, themesOf } from "@/lib/rules/appearance";
import { ThemeCard } from "./theme-card";

const MODE_NAMES: Record<Mode, () => string> = {
  dark: () => t("Тёмная"),
  light: () => t("Светлая"),
};

/** Тёмная или светлая, под ними темы этого варианта. Переключатель ставит пару выбранной темы. */
export function ThemePicker({
  theme,
  own = false,
  limit,
  className,
  onPick,
  onMode = onPick,
}: {
  theme: Theme;
  /** Выбран свой цвет: ни одна карточка не отмечена. */
  own?: boolean;
  /** Сколько тем показать. */
  limit?: number;
  /** Сетка карточек. */
  className: string;
  onPick: (theme: Theme) => void;
  onMode?: (theme: Theme) => void;
}) {
  const mode = modeOf(theme);
  return (
    <div className="flex flex-col gap-3">
      <Segments
        label={t("Тема")}
        options={MODES.map((key) => ({ key, label: MODE_NAMES[key]() }))}
        value={mode}
        onChange={(next) => onMode(pairOf(theme, next))}
      />
      <div role="radiogroup" aria-label={t("Тема")} className={`grid gap-2.5 ${className}`}>
        {themesOf(mode)
          .slice(0, limit)
          .map(({ key }) => (
            <ThemeCard
              key={key}
              theme={key}
              on={theme === key && !own}
              onPick={() => onPick(key)}
            />
          ))}
      </div>
    </div>
  );
}
