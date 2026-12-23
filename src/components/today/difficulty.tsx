"use client";

import { t } from "@/lib/i18n";
import { DIFFICULTIES, REWARD, type Difficulty } from "@/lib/rules/points";
import { formatPoints } from "./format";
import { usePointsOn } from "./today-provider";

export const DIFFICULTY: Record<Difficulty, { label: string; tone: string }> = {
  none: {
    get label() {
      return t("Без очков");
    },
    tone: "text-muted",
  },
  light: {
    get label() {
      return t("Вполсилы");
    },
    tone: "text-pts-light",
  },
  easy: {
    get label() {
      return t("Лёгкое");
    },
    tone: "text-pts-easy",
  },
  medium: {
    get label() {
      return t("Среднее");
    },
    tone: "text-pts-medium",
  },
  hard: {
    get label() {
      return t("Сложное");
    },
    tone: "text-pts-hard",
  },
};

/** Кружок с очками: столько даст выполнение. После выполнения он залит. */
export function PointsMark({
  points,
  label,
  tone = "text-muted",
  done = false,
  small = false,
}: {
  points: number;
  label?: string;
  tone?: string;
  done?: boolean;
  /** У подзадач кружок мельче. */
  small?: boolean;
}) {
  const text = t("{0}{1} за выполнение", label ? `${label}: ` : "", formatPoints(points));
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      data-points={points}
      className={`grid ${small ? "size-5.5 text-[0.625rem]" : "size-7 text-xs"} shrink-0 place-items-center rounded-full leading-none font-bold tabular-nums ring-[1.5px] transition-colors duration-200 ring-inset ${
        done ? "bg-done/15 text-done ring-transparent" : `${tone} ring-current/45`
      }`}
    >
      {points}
    </span>
  );
}

export function DifficultyMark({
  difficulty,
  done,
  small,
}: {
  difficulty: Difficulty;
  done?: boolean;
  small?: boolean;
}) {
  // Без очков в настройках кружков нет.
  if (!usePointsOn()) return null;
  return (
    <PointsMark
      points={REWARD[difficulty].bonus}
      done={done}
      small={small}
      {...DIFFICULTY[difficulty]}
    />
  );
}

export function DifficultyPicker({
  label,
  value,
  onChange,
  options = DIFFICULTIES,
}: {
  label: string;
  value: Difficulty | null;
  onChange: (difficulty: Difficulty) => void;
  options?: readonly Difficulty[];
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((difficulty) => (
        <button
          key={difficulty}
          type="button"
          aria-pressed={value === difficulty}
          onClick={() => onChange(difficulty)}
          className={`rounded-lg px-3 py-2 text-sm font-bold transition-colors ${
            value === difficulty ? "bg-foreground/12" : "text-muted hover:text-foreground"
          }`}
        >
          {DIFFICULTY[difficulty].label}
        </button>
      ))}
    </div>
  );
}
