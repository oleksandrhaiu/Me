"use client";

import { useState } from "react";
import { Dial, Hero, HERO_GRID } from "@/components/dial";
import { Modal } from "@/components/modal";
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

/** Как ты сегодня: один список, выбран всегда один пункт. */
export function StateScreen() {
  const { mode, grace } = useToday().state;
  const { run, pending, error } = useAction();
  const [choosing, setChoosing] = useState<GraceTarget | null>(null);
  const current: Choice = mode === "sick" ? "sick" : (grace.target ?? "usual");

  const pick = (choice: Choice) => {
    if (choice === current) return;
    if (choice === "sick") void run("POST", "/api/mode", { mode: "sick", on: true });
    else if (choice === "usual" || choice === grace.target) {
      void run("POST", "/api/mode", { mode: "sick", on: false });
    } else setChoosing(choice);
  };
  async function spend(target: GraceTarget) {
    if (await run("POST", "/api/mode", { mode: "grace", target })) setChoosing(null);
  }

  const row = (choice: Choice, disabled = false) => {
    const { icon, label, text } = CHOICES[choice];
    const selected = choice === current;
    return (
      <button
        key={choice}
        type="button"
        role="radio"
        aria-checked={selected}
        disabled={disabled || pending}
        onClick={() => pick(choice)}
        className={`flex w-full items-center gap-4 rounded-control px-4 py-3.5 text-left transition-colors disabled:opacity-45 ${
          selected ? "bg-primary/15" : "hover:bg-white/5"
        }`}
      >
        <span
          aria-hidden
          className={`text-2xl transition ${selected ? "" : "opacity-70 grayscale"}`}
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block leading-snug font-bold">{label}</span>
          <span className="block text-sm leading-snug text-muted">{text}</span>
        </span>
        <span
          aria-hidden
          className={`grid size-5.5 shrink-0 place-items-center rounded-full border-2 transition-colors ${
            selected ? "border-primary" : "border-white/20"
          }`}
        >
          {selected && <span className="size-2.5 rounded-full bg-primary" />}
        </span>
      </button>
    );
  };
  // Взятую поблажку не вернуть, поэтому «Обычный день» и остальные недоступны.
  const taken = grace.target !== null;

  return (
    <Screen title="Состояние">
      <div className={HERO_GRID}>
        {/* На телефоне круг только отодвигал бы выбор. */}
        <div className="max-lg:hidden">
          <Hero label="Сейчас">
            <Dial length={0} lively={current !== "usual"}>
              <span key={current} aria-hidden className="screen-in text-7xl">
                {CHOICES[current].icon}
              </span>
            </Dial>
            <div className="relative text-center">
              <p className="text-xl font-bold">{CHOICES[current].label}</p>
              <p className="mt-1 max-w-72 text-muted text-balance">{CHOICES[current].text}</p>
            </div>
          </Hero>
        </div>
        <div
          role="radiogroup"
          aria-label="Как ты сегодня"
          className="-mx-2 flex min-w-0 flex-col gap-1 lg:self-center"
        >
          {row("usual", taken)}
          {row("sick")}
          {/* Болеешь — и так ничего не обязательно, поблажки не нужны. */}
          {(mode !== "sick" || taken) && (
            <>
              <p className="flex justify-between gap-4 px-4 pt-5 pb-1 text-sm text-muted">
                <span className="font-bold">Поблажка</span>
                {taken
                  ? "На сегодня взята"
                  : grace.left > 0
                    ? `Осталось в этом месяце: ${grace.left}`
                    : "В этом месяце закончились"}
              </p>
              {GRACES.map((target) =>
                row(target, taken ? target !== grace.target : grace.left === 0),
              )}
            </>
          )}
          {error && !choosing && (
            <p role="alert" className="px-4 pt-2 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </div>

      {choosing && (
        <Modal title={CHOICES[choosing].label} onClose={() => setChoosing(null)}>
          <p className="mt-2 text-muted">{CHOICES[choosing].text}. Отменить не получится.</p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-6 flex gap-2">
            <button type="button" onClick={() => setChoosing(null)} className="btn flex-1 py-3">
              Не сейчас
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => spend(choosing)}
              className="btn btn-primary flex-1 py-3"
            >
              Взять
            </button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}
