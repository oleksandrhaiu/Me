"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { BackHead, Screen } from "@/components/shell/screen";
import { CHOICES, effects, currentChoice, type Choice } from "@/components/state-choices";
import { useAction, useToday } from "@/components/today/today-provider";
import type { GraceTarget } from "@/lib/rules/gate";
import { Icon } from "@/components/icon";
import { hasGames } from "@/lib/rules/prefs";

const GRACES: GraceTarget[] = ["sleep", "slots", "habit"];

/** Как ты сегодня: ряд лиц, под ним таблица — что это меняет. */
export function StateScreen() {
  const { state } = useToday();
  const { mode, grace } = state;
  const { run, pending, error } = useAction();
  const current = currentChoice(state);
  const [picked, setPicked] = useState<Choice | null>(null);
  const shown = picked ?? current;
  // Взятую поблажку не вернуть, поэтому остальное до завтра недоступно.
  const taken = grace.target !== null;
  const isGrace = GRACES.includes(shown as GraceTarget);
  const choices: Choice[] =
    mode === "sick" && !taken ? ["usual", "sick"] : ["usual", "sick", ...GRACES];
  const blocked = (choice: Choice) =>
    choice !== current &&
    (choice === "usual"
      ? taken && mode !== "sick"
      : choice === "sick"
        ? false
        : taken
          ? choice !== grace.target
          : grace.left === 0);

  async function apply() {
    const body =
      shown === "sick" || shown === "usual" || shown === grace.target
        ? { mode: "sick", on: shown === "sick" }
        : { mode: "grace", target: shown };
    if (await run("POST", "/api/mode", body)) setPicked(null);
  }

  const rows = effects().filter(([key]) => key !== "games" || hasGames(state.prefs.pointsMode));
  const changesOf = (choice: Choice) =>
    rows.flatMap(([key, name]) => {
      const text = CHOICES[choice][key];
      return text ? [{ name, text }] : [];
    });

  return (
    <Screen
      title={t("Состояние")}
      narrow
      head={<BackHead href="/" to={t("К задачам")} title={t("Состояние")} />}
    >
      <div className="flex flex-col gap-8">
        <p className="text-muted">
          {t("Если день не обычный, отметь это: стрики не сгорят, а требования станут мягче")}
        </p>
        <div
          role="radiogroup"
          aria-label={t("Как ты сегодня")}
          className="-mx-1 grid auto-cols-fr grid-flow-col gap-1 sm:gap-2"
        >
          {choices.map((choice, index) => {
            const selected = choice === shown;
            const changes = changesOf(choice);
            return (
              <div key={choice} className="group relative">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-describedby={`hint-${choice}`}
                  disabled={pending}
                  onClick={() => setPicked(choice)}
                  className={`flex size-full flex-col items-center gap-2.5 rounded-card px-1 py-4 text-center transition active:scale-95 ${
                    selected ? "bg-primary/15" : "hover:bg-foreground/5"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`grid size-12 place-items-center rounded-full transition duration-200 sm:size-14 ${
                      selected
                        ? "scale-110 bg-primary/25 text-primary"
                        : blocked(choice)
                          ? "bg-foreground/5 text-muted opacity-40"
                          : "bg-foreground/6 text-muted group-hover:text-foreground"
                    }`}
                  >
                    <Icon path={CHOICES[choice].icon} className="size-6 sm:size-7" />
                  </span>
                  <span
                    className={`text-xs leading-tight font-semibold sm:text-sm ${selected ? "" : "text-muted"}`}
                  >
                    {CHOICES[choice].label}
                  </span>
                </button>
                {/* Под мышью видно сразу. На телефоне то же самое стоит в таблице ниже. */}
                <div
                  id={`hint-${choice}`}
                  role="tooltip"
                  className={`pointer-events-none invisible absolute top-full z-10 mt-2 w-60 rounded-control bg-raised p-4 text-left text-sm opacity-0 shadow-xl shadow-shade/50 transition-opacity pointer-coarse:hidden pointer-fine:group-hover:visible pointer-fine:group-hover:opacity-100 pointer-fine:group-hover:delay-150 ${
                    index < choices.length / 2 ? "left-0" : "right-0"
                  } ${selected ? "hidden" : ""}`}
                >
                  {changes.length === 0 ? (
                    t("Всё как всегда")
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {changes.map(({ name, text }) => (
                        <li key={name}>
                          <span className="text-muted">{name}:</span> {text.toLowerCase()}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <section aria-label={t("Что это меняет")} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title">{CHOICES[shown].label}</h2>
            {shown === current && (
              <p className="text-sm font-bold text-primary">{t("Сейчас так")}</p>
            )}
          </div>
          <dl key={shown} className="group-card screen-in">
            {rows.map(([key, name, usual]) => (
              <div key={key} className="row-line flex gap-4 p-3">
                <dt className="w-24 shrink-0 text-muted">{name}</dt>
                <dd className={CHOICES[shown][key] ? "font-bold" : "text-muted"}>
                  {CHOICES[shown][key] ?? (shown === "usual" ? usual : t("Как обычно"))}
                </dd>
              </div>
            ))}
          </dl>
          {shown !== current && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <button
                type="button"
                disabled={pending || blocked(shown)}
                onClick={apply}
                className="btn btn-primary btn-lg snow-cap"
              >
                {isGrace ? t("Взять поблажку") : t("Выбрать")}
              </button>
              {isGrace && (
                <p className="text-sm text-muted">
                  {blocked(shown)
                    ? taken
                      ? t("Поблажка на сегодня уже взята")
                      : t("Поблажки в этом месяце закончились")
                    : t(
                        "Только на сегодня, отменить нельзя. Осталось в этом месяце: {0}",
                        grace.left,
                      )}
                </p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
        </section>
      </div>
    </Screen>
  );
}
