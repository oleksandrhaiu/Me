"use client";

import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import {
  amountOf,
  isAmount,
  isGoal,
  MAX_AMOUNT,
  MAX_GOAL,
  MAX_UNIT,
  type Goal,
} from "@/lib/rules/habit-goal";
import type { TodayHabit } from "@/lib/today/types";
import { Choices, Field, PILL } from "./form-parts";

/** Цель в форме, как её набирают: пустое поле — ещё не число. */
export interface GoalDraft {
  on: boolean;
  goal: string;
  unit: string;
  step: string;
}

export const draftOf = (habit?: Goal): GoalDraft => ({
  on: Boolean(habit?.goal),
  goal: String(habit?.goal ?? 8),
  unit: habit?.unit ?? "",
  step: String(habit?.step ?? 1),
});

/** Цель из формы. undefined — числа не годятся: нажатие не больше самой цели. */
export function readDraft({ on, goal, unit, step }: GoalDraft) {
  if (!on) return { goal: null, unit: null, step: 1 };
  const [whole, by] = [Number(goal), Number(step)];
  if (!isGoal(whole) || !isGoal(by) || by > whole) return undefined;
  return { goal: whole, unit: unit.trim() || null, step: by };
}

/** Готовые цели: ставят сразу число, единицу и шаг. */
const examples = (): Omit<GoalDraft, "on">[] => [
  { goal: "8", unit: t("стаканов"), step: "1" },
  { goal: "20", unit: t("страниц"), step: "5" },
  { goal: "30", unit: t("минут"), step: "10" },
  { goal: "2000", unit: t("мл"), step: "250" },
  { goal: "50", unit: t("раз"), step: "10" },
];

/** На телефоне 16 px: от меньшего Safari приближает страницу. */
const INPUT =
  "h-8 rounded-lg bg-foreground/6 px-2.5 text-sm font-semibold tabular-nums outline-none focus:bg-foreground/12 pointer-coarse:h-10 pointer-coarse:text-base";

const digits = (text: string) => text.replace(/\D/g, "").slice(0, String(MAX_GOAL).length);

/** «Отметка» или «Количество»: сколько нужно за день и сколько прибавляет нажатие. */
export function GoalFields({
  value,
  onChange,
}: {
  value: GoalDraft;
  onChange: (value: GoalDraft) => void;
}) {
  const set = (patch: Partial<GoalDraft>) => onChange({ ...value, ...patch });
  return (
    <Field
      title={t("Что отмечать")}
      control={
        <Choices
          label={t("Что отмечать")}
          options={[
            { key: "check", label: t("Отметка") },
            { key: "goal", label: t("Количество") },
          ]}
          value={value.on ? "goal" : "check"}
          onChange={(key) => set({ on: key === "goal" })}
        />
      }
    >
      {value.on && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {examples().map((item) => (
              <button
                key={item.unit}
                type="button"
                aria-pressed={item.unit === value.unit}
                onClick={() => set(item)}
                className={PILL}
              >
                {item.unit}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 text-sm">
            <span className="flex-1 text-muted">{t("В день")}</span>
            <input
              inputMode="numeric"
              aria-label={t("Сколько в день")}
              value={value.goal}
              onChange={(event) => set({ goal: digits(event.target.value) })}
              className={`${INPUT} w-16 text-center`}
            />
            <input
              aria-label={t("В чём считать")}
              placeholder={t("раз")}
              value={value.unit}
              onChange={(event) => set({ unit: event.target.value })}
              maxLength={MAX_UNIT}
              autoComplete="off"
              className={`${INPUT} w-28`}
            />
          </div>
          <div className="flex items-center gap-1.5 text-sm">
            <span className="flex-1 text-muted">{t("Одно нажатие")}</span>
            <span aria-hidden className="text-muted">
              +
            </span>
            <input
              inputMode="numeric"
              aria-label={t("Сколько прибавляет нажатие")}
              value={value.step}
              onChange={(event) => set({ step: digits(event.target.value) })}
              className={`${INPUT} w-16 text-center`}
            />
          </div>
          {!readDraft(value) && (
            <p className="text-sm text-danger">
              {t("Нужны целые числа, и нажатие не больше цели")}
            </p>
          )}
        </>
      )}
    </Field>
  );
}

/** «3/8 стаканов» — сколько набрано сегодня. null — обычная привычка. */
export const progressLabel = (habit: TodayHabit): string | null =>
  habit.goal ? `${amountOf(habit)}/${habit.goal}${habit.unit ? ` ${habit.unit}` : ""}` : null;

/** «8 стаканов в день» — сама цель. */
export const goalLabel = ({ goal, unit }: Goal): string | null =>
  goal ? t("{0} в день", `${goal}${unit ? ` ${unit}` : ""}`) : null;

/** Набранное сегодня в карточке: шаг назад, точное число и шаг вперёд. Больше цели — можно. */
export function AmountControl({
  habit,
  disabled,
  onSet,
}: {
  habit: TodayHabit;
  disabled: boolean;
  onSet: (amount: number) => void;
}) {
  const { step = 1, unit, goal } = habit;
  const amount = amountOf(habit);
  const [typed, setTyped] = useState<string | null>(null);

  function save() {
    if (typed === null) return;
    const next = Number(typed);
    if (typed !== "" && isAmount(next) && next !== amount) onSet(next);
    setTyped(null);
  }
  const button = (to: number, label: string, path: string) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled || to === amount}
      onClick={() => onSet(to)}
      className="icon-btn bg-foreground/6 disabled:opacity-40"
    >
      <Icon path={path} />
    </button>
  );

  return (
    <section aria-label={t("Сегодня")} className="flex items-center gap-3">
      {button(Math.max(0, amount - step), t("Убрать {0}", step), "M3 8h10")}
      <label className="flex min-w-0 items-baseline gap-1.5 tabular-nums">
        <input
          inputMode="numeric"
          aria-label={t("Набрано сегодня")}
          disabled={disabled}
          value={typed ?? String(amount)}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) =>
            setTyped(event.target.value.replace(/\D/g, "").slice(0, String(MAX_AMOUNT).length))
          }
          onBlur={save}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          style={{ width: `${Math.max(2, (typed ?? String(amount)).length) + 1.5}ch` }}
          className="rounded-control bg-foreground/6 py-1 text-center text-2xl font-bold outline-none focus:bg-foreground/12"
        />
        <span className="truncate text-muted">
          / {goal} {unit}
        </span>
      </label>
      {button(Math.min(MAX_AMOUNT, amount + step), t("Прибавить {0}", step), ICONS.plus)}
    </section>
  );
}
