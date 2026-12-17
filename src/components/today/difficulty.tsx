"use client";

import { DIFFICULTIES, REWARD, type Difficulty } from "@/lib/rules/points";
import { formatPoints } from "./format";

export const DIFFICULTY: Record<Difficulty, { label: string; tone: string }> = {
  easy: { label: "Лёгкое", tone: "text-success" },
  medium: { label: "Среднее", tone: "text-glow" },
  hard: { label: "Сложное", tone: "text-danger" },
};

/** Кружок с очками: столько даст выполнение. После выполнения он залит. */
export function PointsMark({
  points,
  label,
  tone = "text-muted",
  done = false,
}: {
  points: number;
  label?: string;
  tone?: string;
  done?: boolean;
}) {
  const text = `${label ? `${label}: ` : ""}${formatPoints(points)} за выполнение`;
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      className={`grid size-7 shrink-0 place-items-center rounded-full text-xs leading-none font-bold tabular-nums ring-[1.5px] transition-colors duration-200 ring-inset ${
        done ? "bg-success/15 text-success ring-transparent" : `${tone} ring-current/45`
      }`}
    >
      {points}
    </span>
  );
}

export function DifficultyMark({ difficulty, done }: { difficulty: Difficulty; done?: boolean }) {
  return <PointsMark points={REWARD[difficulty].bonus} done={done} {...DIFFICULTY[difficulty]} />;
}

export function DifficultyPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Difficulty | null;
  onChange: (difficulty: Difficulty) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {DIFFICULTIES.map((difficulty) => (
        <button
          key={difficulty}
          type="button"
          aria-pressed={value === difficulty}
          onClick={() => onChange(difficulty)}
          className={`rounded-lg px-3 py-2 text-sm font-bold transition-colors ${
            value === difficulty ? "bg-white/12" : "text-muted hover:text-foreground"
          }`}
        >
          {DIFFICULTY[difficulty].label}
        </button>
      ))}
    </div>
  );
}
