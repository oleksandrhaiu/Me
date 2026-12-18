"use client";

import { AnimatePresence } from "motion/react";
import { useEffect } from "react";
import { useMedia } from "@/components/use-media";
import { plural, t } from "@/lib/i18n";
import { Icon, ICONS } from "@/components/icon";
import { HabitDetail } from "@/components/today/habit-detail";
import { HabitList } from "@/components/today/habit-list";
import { useTogether } from "@/components/today/habit-together";
import { TaskPeek } from "@/components/today/task-detail";
import { useToday } from "@/components/today/today-provider";
import { withHabit } from "@/lib/rules/optimistic";
import { WeekHead } from "./habit-sleep";

/**
 * Раздел привычек: слева список с неделей отметок, справа карточка выбранной. На компьютере
 * карточка стоит рядом всегда, на телефоне выезжает снизу.
 */
export function HabitsScreen() {
  // Карточка одна: на широком экране рядом со списком, на узком — выезжает.
  const wide = useMedia("(min-width: 64rem)");
  const { state, habitId, openHabit } = useToday();
  const { data: together } = useTogether();
  const habit = state.habits.find(({ id }) => id === habitId);
  const due = state.habits.filter(({ rest }) => !rest);
  const done = due.filter(({ done }) => done).length;
  const close = () => openHabit(null);

  // Карточка этого экрана не переходит на «Дела» открытой.
  useEffect(() => () => openHabit(null), [openHabit]);

  return (
    <div className="pane flex min-h-full flex-col md:h-full lg:flex-row lg:overflow-hidden">
      <div className="min-w-0 p-4 pb-24 [scrollbar-width:thin] md:p-8 lg:h-full lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          <header className="flex items-end justify-between gap-4 pl-3 md:pl-0">
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-bold">{t("Привычки")}</h1>
              {due.length > 0 && (
                <p className="text-sm text-muted tabular-nums">
                  {done === due.length
                    ? t("На сегодня всё")
                    : t(
                        "Сегодня осталось {0}",
                        plural(due.length - done, "привычка|привычки|привычек"),
                      )}
                </p>
              )}
            </div>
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
      <aside
        aria-label={t("Привычка")}
        className="hidden border-white/8 bg-pane [scrollbar-width:thin] lg:block lg:h-full lg:w-md lg:shrink-0 lg:overflow-y-auto lg:rounded-tl-card lg:border-t lg:border-l"
      >
        {habit && wide ? (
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
