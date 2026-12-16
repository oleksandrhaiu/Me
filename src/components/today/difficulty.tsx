"use client";

import { DIFFICULTIES, MAX_HARD_TASKS, type Difficulty } from "@/lib/rules/points";

export const DIFFICULTY: Record<Difficulty, { label: string; tone: string; level: number }> = {
  easy: { label: "Лёгкое", tone: "text-success", level: 1 },
  medium: { label: "Среднее", tone: "text-glow", level: 2 },
  hard: { label: "Сложное", tone: "text-danger", level: 3 },
};

/** Одна, две или три полоски: видно и без цвета. */
export function DifficultyMark({ difficulty }: { difficulty: Difficulty }) {
  const { label, tone, level } = DIFFICULTY[difficulty];
  return (
    <span role="img" aria-label={label} title={label} className={`flex items-end gap-0.5 ${tone}`}>
      {[1, 2, 3].map((step) => (
        <span
          key={step}
          style={{ height: 4 + step * 3 }}
          className={`w-1 rounded-full bg-current ${step > level ? "opacity-20" : ""}`}
        />
      ))}
    </span>
  );
}

export function DifficultyPicker({
  label,
  value,
  onChange,
  hardDisabled = false,
}: {
  label: string;
  value: Difficulty | null;
  onChange: (difficulty: Difficulty) => void;
  hardDisabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1">
      {DIFFICULTIES.map((difficulty) => {
        const disabled = difficulty === "hard" && hardDisabled;
        return (
          <button
            key={difficulty}
            type="button"
            disabled={disabled}
            title={disabled ? `Сложных дел в день не больше ${MAX_HARD_TASKS}` : undefined}
            aria-pressed={value === difficulty}
            onClick={() => onChange(difficulty)}
            className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-bold transition-colors disabled:opacity-40 ${
              value === difficulty ? "bg-white/12" : "text-muted hover:text-foreground"
            }`}
          >
            <DifficultyMark difficulty={difficulty} />
            {DIFFICULTY[difficulty].label}
          </button>
        );
      })}
    </div>
  );
}
