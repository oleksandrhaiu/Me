"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { HabitDetail } from "@/components/today/habit-detail";
import { useTogether } from "@/components/today/habit-together";
import { useKeyboard } from "@/components/today/mobile-add";
import { TaskPeek } from "@/components/today/task-detail";
import { useToday } from "@/components/today/today-provider";
import { PHONE, useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import { NewHabit } from "./habit-form";
import { HabitSettings } from "./habit-settings";
import { HABIT_SETTINGS, NEW_HABIT, useHabitPanel } from "./use-habit-panel";

/**
 * Всё о привычках в одной панели, той же, что у задач: карточка, новая и настройка. На компьютере справа,
 * на телефоне снизу. Содержимое меняется на месте, панель второй раз не выезжает.
 */
export function HabitPanel({ day }: { day?: string }) {
  const { state, habitId, habitTab, openHabit } = useToday();
  const { data: together } = useTogether();
  const open = useHabitPanel();
  const phone = useMedia(PHONE, false);
  const habit = state.habits.find(({ id }) => id === habitId);
  const close = useCallback(() => openHabit(null), [openHabit]);
  // Привычку открыли из общей настройки — из карточки можно вернуться туда же.
  const [was, setWas] = useState(habitId);
  const [fromSettings, setFromSettings] = useState(false);
  if (was !== habitId) {
    setWas(habitId);
    setFromSettings(was === HABIT_SETTINGS);
  }
  // Пока пишут название, страница под листом стоит, а низ формы можно докрутить из-под клавиатуры.
  const keyboard = useKeyboard(phone && habitId === NEW_HABIT);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      // Сначала закрывается то, что сверху: окно, меню или выбор смайлика.
      if (
        event.key !== "Escape" ||
        document.querySelector("dialog[open], [role=menu], :popover-open")
      )
        return;
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  const label =
    habitId === NEW_HABIT
      ? t("Новая привычка")
      : habitId === HABIT_SETTINGS
        ? t("Настройка привычек")
        : t("Привычка");

  return (
    <AnimatePresence>
      {open && (
        <TaskPeek key="habit" label={label} view={`${habitId}/${habitTab}`} onClose={close}>
          {habit ? (
            <HabitDetail
              key={habit.id}
              habit={habit}
              day={day}
              together={together}
              onClose={close}
              onBack={fromSettings ? () => openHabit(HABIT_SETTINGS) : undefined}
            />
          ) : habitId === NEW_HABIT ? (
            <div style={{ paddingBottom: keyboard }}>
              <NewHabit onClose={close} />
            </div>
          ) : (
            <HabitSettings onClose={close} />
          )}
        </TaskPeek>
      )}
    </AnimatePresence>
  );
}
