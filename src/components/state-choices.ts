import { t } from "@/lib/i18n";
import { ICONS } from "@/components/icon";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import type { GraceTarget } from "@/lib/rules/gate";
import type { TodayState } from "@/lib/today/types";

export type Choice = "usual" | "sick" | GraceTarget;

interface Effects {
  /** Путь значка из ICONS. */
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
  usual: {
    icon: ICONS.calm,
    get label() {
      return t("Обычный день");
    },
  },
  sick: {
    icon: ICONS.sick,
    get label() {
      return t("Болею");
    },
    get sleep() {
      return t("Отмечать не нужно");
    },
    get tasks() {
      return t("Не обязательны");
    },
    get habits() {
      return t("Не обязательны");
    },
    get streaks() {
      return t("Все на паузе");
    },
    get games() {
      return t("Немного, если это включено в аккаунте");
    },
  },
  sleep: {
    icon: ICONS.tired,
    get label() {
      return t("Плохая ночь");
    },
    get sleep() {
      return t("Прошлая ночь не считается");
    },
    get streaks() {
      return t("Стрик сна на паузе");
    },
    get games() {
      return t("Лимит не урезается");
    },
  },
  slots: {
    icon: ICONS.lowBattery,
    get label() {
      return t("Нет сил на задачи");
    },
    get tasks() {
      return t("{0} очков набирать не нужно", DAY_GOAL_POINTS);
    },
    get streaks() {
      return t("Стрик задач на паузе");
    },
    get games() {
      return t("Открывает любая задача");
    },
  },
  habit: {
    icon: ICONS.leaf,
    get label() {
      return t("Не до привычек");
    },
    get habits() {
      return t("Не обязательны");
    },
    get streaks() {
      return t("Стрики привычек на паузе");
    },
  },
};

export const effects = () =>
  [
    ["sleep", t("Сон"), t("По графику")],
    ["tasks", t("Задачи"), t("{0} очков — цель дня", DAY_GOAL_POINTS)],
    ["habits", t("Привычки"), t("По 5 очков")],
    ["streaks", t("Стрики"), t("Растут, если день удался")],
    ["games", t("Игры"), t("Открывают очки")],
  ] as const;

export const currentChoice = ({ mode, grace }: TodayState): Choice =>
  mode === "sick" ? "sick" : (grace.target ?? "usual");

/** Ссылка на «Состояние»: в обычный день — вопрос, ради которого туда заходят, иначе — режим. */
export function stateLink(state: TodayState) {
  const choice = currentChoice(state);
  return {
    usual: choice === "usual",
    icon: CHOICES[choice].icon,
    label: choice === "usual" ? t("Болеешь или нет сил?") : CHOICES[choice].label,
  };
}
