"use client";

import { AnimatePresence } from "motion/react";
import { useEffect } from "react";
import { useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import { Icon, ICONS } from "@/components/icon";
import { HabitDetail } from "@/components/today/habit-detail";
import { HabitList } from "@/components/today/habit-list";
import { useTogether } from "@/components/today/habit-together";
import { TaskPeek } from "@/components/today/task-detail";
import { useToday } from "@/components/today/today-provider";
import { withHabit } from "@/lib/rules/optimistic";
import { HabitAdd } from "./habit-add";
import { WeekHead } from "./habit-sleep";

/**
 * Раздел привычек: список с неделей отметок, справа карточка выбранной. На компьютере карточка
 * встаёт рядом, когда привычку выбрали, на телефоне выезжает снизу. Новая — кнопкой «+» на телефоне.
 */
export function HabitsScreen() {
  // Карточка одна: на широком экране рядом со списком, на узком — выезжает.
  const wide = useMedia("(min-width: 64rem)");
  const { state, habitId, openHabit } = useToday();
  const { data: together } = useTogether();
  const habit = state.habits.find(({ id }) => id === habitId);
  const close = () => openHabit(null);

  // Карточка этого экрана не переходит на «Дела» открытой.
  useEffect(() => () => openHabit(null), [openHabit]);

  return (
    <div className="pane flex min-h-full flex-col md:h-full lg:flex-row lg:overflow-hidden">
      <div className="min-w-0 p-4 pb-24 [scrollbar-width:thin] md:p-8 lg:h-full lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          <header className="flex items-end justify-between gap-4 pl-3 md:pl-0">
            <h1 className="text-2xl font-bold">{t("Привычки")}</h1>
            {state.habits.length > 0 && (
              <span className="pr-18 max-md:hidden">
                <WeekHead />
              </span>
            )}
          </header>
          <HabitList standalone />
          <SleepSuggestion />
        </div>
      </div>
      {/* Карточка справа — только у выбранной привычки: пустая колонка место не занимает. */}
      {habit && wide && (
        <aside
          aria-label={t("Привычка")}
          className="border-white/8 bg-pane [scrollbar-width:thin] lg:h-full lg:w-md lg:shrink-0 lg:overflow-y-auto lg:rounded-tl-card lg:border-t lg:border-l"
        >
          <HabitDetail key={habit.id} habit={habit} together={together} onClose={close} />
        </aside>
      )}
      <HabitAdd />
      <div className="lg:hidden">
        <AnimatePresence>
          {habit && !wide && (
            <TaskPeek key="habit" label={t("Привычка")} onClose={close}>
              <HabitDetail key={habit.id} habit={habit} together={together} onClose={close} />
            </TaskPeek>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Режима сна ещё нет — одна тихая строка: привычка, которую ставит сам экран сна. */
function SleepSuggestion() {
  const { state, act } = useToday();
  if (state.habits.some(({ link }) => link === "sleep")) return null;

  function add() {
    const id = crypto.randomUUID();
    const name = t("Режим сна");
    act("POST", "/api/habits", { id, name, link: "sleep" }, withHabit(id, name, null, "sleep"));
  }

  return (
    <div className="group-card flex items-center gap-3 p-3 pr-3">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"
      >
        <Icon path={ICONS.moon} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{t("Режим сна")}</p>
        <p className="text-sm text-muted">{t("Лёг и встал вовремя — отметится само")}</p>
      </div>
      <button type="button" onClick={add} className="btn btn-primary shrink-0 px-4 py-2 text-sm">
        {t("Добавить")}
      </button>
    </div>
  );
}
