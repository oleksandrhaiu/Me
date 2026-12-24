"use client";

import { createPortal } from "react-dom";
import { ICONS } from "@/components/icon";
import { Capsule } from "@/components/today/mobile-add";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { HABIT_SETTINGS, NEW_HABIT, useHabitPanel } from "./use-habit-panel";

/** Капсула раздела на телефоне: «+» — новая привычка, слева — настройка всех. Обе открывают панель. */
export function HabitAdd() {
  const { openHabit } = useToday();
  const open = useHabitPanel();
  // Вне экрана раздела, как у задач: свайп между разделами его сдвигает.
  return createPortal(
    <Capsule
      shown={!open}
      menu={t("Настройка привычек")}
      // У задач здесь списки, поэтому значок другой.
      icon={ICONS.settings}
      add={t("Новая привычка")}
      onMenu={() => openHabit(HABIT_SETTINGS)}
      onAdd={() => openHabit(NEW_HABIT)}
    />,
    document.body,
  );
}
