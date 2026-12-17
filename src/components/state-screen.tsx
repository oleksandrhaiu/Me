"use client";

import { useState } from "react";
import { Screen } from "@/components/shell/screen";
import { useAction, useToday } from "@/components/today/today-provider";
import type { GraceTarget } from "@/lib/rules/gate";

type Choice = "usual" | "sick" | GraceTarget;

const CHOICES: Record<Choice, { icon: string; label: string; text: string }> = {
  usual: { icon: "🙂", label: "Обычный день", text: "Всё как всегда" },
  sick: {
    icon: "🤒",
    label: "Болею",
    text: "Ничего не обязательно, стрики на паузе, игр немного",
  },
  sleep: { icon: "🥱", label: "Плохая ночь", text: "Прошлая ночь не считается" },
  slots: {
    icon: "🪫",
    label: "Нет сил на дела",
    text: "Играть можно без цели в очках, стрик дел сохранится",
  },
  habit: { icon: "🍃", label: "Не до привычек", text: "Стрики привычек сохранятся" },
};
const GRACES: GraceTarget[] = ["sleep", "slots", "habit"];

/** Как ты сегодня: ряд лиц, под ним — что это меняет. */
export function StateScreen() {
  const { mode, grace } = useToday().state;
  const { run, pending, error } = useAction();
  const current: Choice = mode === "sick" ? "sick" : (grace.target ?? "usual");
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

  const { label, text } = CHOICES[shown];
  return (
    <Screen title="Состояние">
      <div className="flex max-w-2xl flex-col gap-8">
        <div
          role="radiogroup"
          aria-label="Как ты сегодня"
          className="-mx-1 grid auto-cols-fr grid-flow-col gap-1 sm:gap-2"
        >
          {choices.map((choice) => {
            const selected = choice === shown;
            return (
              <button
                key={choice}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={pending}
                onClick={() => setPicked(choice)}
                className={`flex flex-col items-center gap-2.5 rounded-card px-1 py-4 text-center transition active:scale-95 ${
                  selected ? "bg-primary/18" : "hover:bg-white/5"
                }`}
              >
                <span
                  aria-hidden
                  className={`text-4xl transition-transform duration-200 sm:text-5xl ${
                    selected ? "scale-115" : blocked(choice) ? "opacity-35 grayscale" : "opacity-75"
                  }`}
                >
                  {CHOICES[choice].icon}
                </span>
                <span
                  className={`text-xs leading-tight font-semibold sm:text-sm ${selected ? "" : "text-muted"}`}
                >
                  {CHOICES[choice].label}
                </span>
              </button>
            );
          })}
        </div>

        <section aria-label="Что это меняет" className="flex flex-col gap-4">
          <div key={shown} className="screen-in">
            <h2 className="text-2xl font-extrabold">{label}</h2>
            <p className="mt-2 text-lg text-muted">{text}</p>
            {isGrace && shown !== current && (
              <p className="mt-2 text-sm text-muted">
                {blocked(shown)
                  ? taken
                    ? "Поблажка на сегодня уже взята"
                    : "Поблажки в этом месяце закончились"
                  : `Это поблажка на сегодня, отменить её нельзя. Осталось в этом месяце: ${grace.left}`}
              </p>
            )}
          </div>
          {shown === current ? (
            <p className="text-sm font-bold text-primary">Сейчас так</p>
          ) : (
            <button
              type="button"
              disabled={pending || blocked(shown)}
              onClick={apply}
              className="btn btn-primary self-start rounded-full px-8 py-3"
            >
              {isGrace ? "Взять поблажку" : "Выбрать"}
            </button>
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
