import type { GraceTarget } from "@/lib/rules/gate";
import type { TodayState } from "@/lib/today/types";

export type Choice = "usual" | "sick" | GraceTarget;

interface Effects {
  icon: string;
  label: string;
  /** Что меняется. Пропуск значит «как обычно». */
  sleep?: string;
  tasks?: string;
  habits?: string;
  streaks?: string;
  games?: string;
}

export const CHOICES: Record<Choice, Effects> = {
  usual: { icon: "🙂", label: "Обычный день" },
  sick: {
    icon: "🤒",
    label: "Болею",
    sleep: "Отмечать не нужно",
    tasks: "Не обязательны",
    habits: "Не обязательны",
    streaks: "Все на паузе",
    games: "Немного, если это включено в аккаунте",
  },
  sleep: {
    icon: "🥱",
    label: "Плохая ночь",
    sleep: "Прошлая ночь не считается",
    streaks: "Стрик сна на паузе",
    games: "Лимит не урезается",
  },
  slots: {
    icon: "🪫",
    label: "Нет сил на дела",
    tasks: "30 очков набирать не нужно",
    streaks: "Стрик дел на паузе",
    games: "Открывает любое дело",
  },
  habit: {
    icon: "🍃",
    label: "Не до привычек",
    habits: "Не обязательны",
    streaks: "Стрики привычек на паузе",
  },
};

export const EFFECTS = [
  ["sleep", "Сон", "По графику"],
  ["tasks", "Дела", "30 очков — цель дня"],
  ["habits", "Привычки", "По 5 очков"],
  ["streaks", "Стрики", "Растут, если день удался"],
  ["games", "Игры", "Открывают очки"],
] as const;

export const currentChoice = ({ mode, grace }: TodayState): Choice =>
  mode === "sick" ? "sick" : (grace.target ?? "usual");
