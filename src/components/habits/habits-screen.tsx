"use client";

import { AnimatePresence } from "motion/react";
import { useEffect } from "react";
import { plural, t } from "@/lib/i18n";
import { HabitDetail } from "@/components/today/habit-detail";
import { HabitList } from "@/components/today/habit-list";
import { useTogether } from "@/components/today/habit-together";
import { TaskPeek } from "@/components/today/task-detail";
import { useToday } from "@/components/today/today-provider";

/**
 * Раздел привычек: слева список, справа карточка выбранной. На компьютере карточка стоит рядом
 * всегда, на телефоне выезжает снизу.
 */
export function HabitsScreen() {
  const { state, habitId, openHabit } = useToday();
  const { data: together } = useTogether();
  const habit = state.habits.find(({ id }) => id === habitId);
  const due = state.habits.filter(({ rest }) => !rest);
  const done = due.filter(({ done }) => done).length;
  const close = () => openHabit(null);

  // Карточка этого экрана не переходит на «Дела» открытой.
  useEffect(() => () => openHabit(null), [openHabit]);

  return (
    <div className="pane flex flex-col md:h-full lg:flex-row lg:overflow-hidden">
      <div className="min-w-0 p-4 pb-24 [scrollbar-width:thin] md:p-8 lg:h-full lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <header className="flex flex-col gap-1 px-3.5 md:px-0">
            <h1 className="text-2xl font-bold">{t("Привычки")}</h1>
            {due.length > 0 && (
              <p className="text-sm text-muted">
                {done === due.length
                  ? t("На сегодня всё")
                  : t(
                      "Сегодня осталось {0}",
                      plural(due.length - done, "привычка|привычки|привычек"),
                    )}
              </p>
            )}
          </header>
          <HabitList standalone />
        </div>
      </div>
      <aside
        aria-label={t("Привычка")}
        className="hidden border-white/8 bg-pane [scrollbar-width:thin] lg:block lg:h-full lg:w-md lg:shrink-0 lg:overflow-y-auto lg:rounded-tl-card lg:border-t lg:border-l"
      >
        {habit ? (
          <HabitDetail key={habit.id} habit={habit} together={together} onClose={close} />
        ) : (
          <p className="p-8 text-sm text-muted">
            {state.habits.length > 0
              ? t("Выбери привычку — здесь будут её календарь и серии")
              : t("Добавь первую привычку слева")}
          </p>
        )}
      </aside>
      <div className="lg:hidden">
        <AnimatePresence>
          {habit && (
            <TaskPeek key="habit" label={t("Привычка")} onClose={close}>
              <HabitDetail key={habit.id} habit={habit} together={together} onClose={close} />
            </TaskPeek>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
