"use client";

import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { DIFFICULTIES, type Difficulty } from "@/lib/rules/points";
import { weekStart } from "@/lib/rules/progress";
import { PRIORITIES, type Priority } from "@/lib/rules/tasks";
import { addDays } from "@/lib/rules/time";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import { Flag, PRIORITY } from "./task-menus";
import { useToday } from "./today-provider";

/**
 * Верх меню дела и меню нескольких дел: когда, приоритет, очки. У одного дела value отмечает
 * нынешний выбор, у нескольких его нет.
 */
const OPTION =
  "grid flex-1 place-items-center rounded-lg py-1.5 transition-colors hover:bg-foreground/8 aria-pressed:bg-foreground/12 aria-pressed:shadow-sm";
const DAY =
  "flex flex-col items-center gap-1 rounded-control bg-foreground/4 py-2 text-[0.6875rem] font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground aria-pressed:bg-primary/20 aria-pressed:text-foreground";

export function WhenPart({
  value,
  clearable = true,
  onDay,
  onClear,
  onCustom,
}: {
  value?: string | null;
  /** Есть что убирать: у дела без даты кнопки «Без даты» нет. */
  clearable?: boolean;
  onDay: (day: string) => void;
  onClear: () => void;
  onCustom: () => void;
}) {
  const today = useToday().state.dayDate;
  const dates: [keyof typeof ICONS, string, string][] = [
    ["sun", t("Сегодня"), today],
    ["sunrise", t("Завтра"), addDays(today, 1)],
    ["nextWeek", t("Пн"), addDays(weekStart(today), 7)],
  ];
  return (
    <section aria-label={t("Когда")} className="px-1.5 pt-1.5 pb-1">
      <div className="mb-2.5 flex h-6 items-center justify-between">
        <h3 className="text-sm font-bold">{t("Когда")}</h3>
        {clearable && (
          <button
            type="button"
            onClick={onClear}
            className="-mr-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground"
          >
            {t("Без даты")}
          </button>
        )}
      </div>
      <div role="group" aria-label={t("Дата")} className="grid grid-cols-4 gap-1.5">
        {dates.map(([icon, label, day]) => (
          <button
            key={icon}
            type="button"
            aria-pressed={value === undefined ? undefined : value === day}
            onClick={() => onDay(day)}
            className={DAY}
          >
            <Icon path={ICONS[icon]} className={`size-5 ${value === day ? "text-primary" : ""}`} />
            {label}
          </button>
        ))}
        <button type="button" onClick={onCustom} className={DAY}>
          <Icon path={ICONS.calendar} className="size-5" />
          {t("Своя")}
        </button>
      </div>
    </section>
  );
}

export function PriorityPart({
  value,
  onPick,
}: {
  value?: Priority;
  onPick: (priority: Priority) => void;
}) {
  return (
    <section aria-label={t("Приоритет")} className="px-1.5 pt-2 pb-1">
      <h3 className="mb-2 text-sm font-bold">{t("Приоритет")}</h3>
      <div
        role="group"
        aria-label={t("Приоритет")}
        className="flex rounded-control bg-foreground/4 p-0.5"
      >
        {PRIORITIES.map((priority) => (
          <button
            key={priority}
            type="button"
            title={PRIORITY[priority].label}
            aria-label={PRIORITY[priority].label}
            aria-pressed={value === undefined ? undefined : value === priority}
            onClick={() => onPick(priority)}
            className={OPTION}
          >
            <Flag priority={priority} />
          </button>
        ))}
      </div>
    </section>
  );
}

export function PointsPart({
  value,
  onPick,
}: {
  value?: Difficulty;
  onPick: (difficulty: Difficulty) => void;
}) {
  return (
    <section aria-label={t("Очки")} className="px-1.5 pt-2 pb-1">
      <h3 className="mb-2 text-sm font-bold">{t("Очки")}</h3>
      <div
        role="group"
        aria-label={t("Очки")}
        className="flex rounded-control bg-foreground/4 p-0.5"
      >
        {DIFFICULTIES.map((difficulty) => (
          <button
            key={difficulty}
            type="button"
            title={DIFFICULTY[difficulty].label}
            aria-label={DIFFICULTY[difficulty].label}
            aria-pressed={value === undefined ? undefined : value === difficulty}
            onClick={() => onPick(difficulty)}
            className={OPTION}
          >
            <DifficultyMark difficulty={difficulty} />
          </button>
        ))}
      </div>
    </section>
  );
}
