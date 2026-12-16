"use client";

import { useState, type ReactNode } from "react";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction } from "@/components/today/today-provider";
import {
  AGES,
  MORNINGS,
  recommendSleep,
  type Age,
  type Morning,
  type SleepAnswers,
} from "@/lib/rules/schedule";

const HOURS = [5, 6, 7, 8, 9, 10];
const STEPS = 5;

/** Пять коротких вопросов и готовый график. Ответы никуда не сохраняются. */
export function SleepQuiz({
  wake: currentWake,
  onClose,
  onSaved,
}: {
  wake: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { run, pending, error } = useAction();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<SleepAnswers>>({ wake: currentWake });

  const answer = (patch: Partial<SleepAnswers>) => {
    setAnswers({ ...answers, ...patch });
    setStep(step + 1);
  };
  const chips = <K extends string | number>(
    items: { key: K; label: string }[],
    selected: K | undefined,
    onPick: (key: K) => void,
  ) => (
    <div className="grid grid-cols-3 gap-2">
      {items.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={selected === key}
          onClick={() => onPick(key)}
          className={`btn px-2 py-4 ${selected === key ? "btn-primary" : ""}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const hours = (key: "usual" | "free") =>
    chips(
      HOURS.map((hour) => ({ key: hour * 60, label: hour === 10 ? "10+ ч" : `${hour} ч` })),
      answers[key],
      (minutes) => answer({ [key]: minutes }),
    );

  const questions: [string, ReactNode][] = [
    [
      "Сколько тебе лет?",
      chips(
        (Object.keys(AGES) as Age[]).map((key) => ({ key, label: AGES[key].label })),
        answers.age,
        (age) => answer({ age }),
      ),
    ],
    [
      "Во сколько встаёшь в будни?",
      <form
        key="wake"
        onSubmit={(event) => {
          event.preventDefault();
          answer({ wake: String(new FormData(event.currentTarget).get("wake")) });
        }}
        className="flex gap-2"
      >
        <input
          type="time"
          name="wake"
          aria-label="Время подъёма"
          defaultValue={answers.wake}
          required
          className="field text-center font-mono text-xl"
        />
        <button type="submit" className="btn btn-primary px-6">
          Дальше
        </button>
      </form>,
    ],
    ["Сколько спишь в будни?", hours("usual")],
    ["А без будильника?", hours("free")],
    [
      "Как чувствуешь себя утром?",
      chips(
        (Object.keys(MORNINGS) as Morning[]).map((key) => ({ key, label: MORNINGS[key].label })),
        answers.morning,
        (morning) => answer({ morning }),
      ),
    ],
  ];

  const advice = step === STEPS ? recommendSleep(answers as SleepAnswers) : null;

  return (
    <Modal title={advice ? "Твой график" : questions[step][0]} onClose={onClose}>
      {advice ? (
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Отбой", advice.schedule.weekday.bed],
              ["Подъём", advice.schedule.weekday.wake],
              ["Цель", formatDuration(advice.schedule.goalMinutes)],
            ].map(([name, value]) => (
              <div key={name} className="rounded-control bg-white/5 px-2 py-4">
                <p className="font-mono text-xl font-bold tabular-nums">{value}</p>
                <p className="text-xs text-muted">{name}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted">
            {advice.targetBed === advice.schedule.weekday.bed
              ? "С запасом 15 минут на то, чтобы уснуть. "
              : `Лучше ложиться в ${advice.targetBed}, но придём к этому постепенно. `}
            В выходные всё на час позже.
          </p>
          <p className="text-xs text-muted">
            Это ориентир по нормам для возраста, а не медицинский совет. Если неделями не
            высыпаешься, поговори с врачом.
          </p>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (await run("PUT", "/api/sleep/schedule", advice.schedule)) onSaved();
            }}
            className="btn btn-primary py-3"
          >
            {pending ? "Сохраняем…" : "Поставить"}
          </button>
        </div>
      ) : (
        <div className="mt-5">{questions[step][1]}</div>
      )}
      <div className="mt-5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => (step > 0 ? setStep(step - 1) : onClose())}
          className="-ml-3 rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-foreground"
        >
          {step > 0 ? "Назад" : "Закрыть"}
        </button>
        {!advice && (
          <p className="font-mono text-sm text-muted tabular-nums">
            {step + 1}/{STEPS}
          </p>
        )}
      </div>
    </Modal>
  );
}
