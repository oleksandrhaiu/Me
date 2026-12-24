"use client";

import { useCallback, useEffect, useState } from "react";
import { ArchivedHabits } from "@/components/history/archived-habits";
import { PHONE, useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import { Icon, ICONS } from "@/components/icon";
import { HabitList } from "@/components/today/habit-list";
import { useToday } from "@/components/today/today-provider";
import { withHabit } from "@/lib/rules/optimistic";
import { HabitAdd } from "./habit-add";
import { HabitPanel } from "./habit-panel";
import { HabitCalendar, useHabitWeek, WeekHead, WeekStrip } from "./habit-week";
import { monthName } from "./month";
import { HABIT_SETTINGS, NEW_HABIT, useHabitPanel } from "./use-habit-panel";
import { Popover, type Point } from "@/components/popover";
import { formatDay } from "@/components/today/format";
import { hasPoints } from "@/lib/rules/prefs";

/**
 * Раздел привычек: список с неделей отметок за любой день, справа панель с карточкой выбранной, новой
 * привычкой или настройкой всех. На телефоне панель выезжает снизу, новая — кнопкой «+».
 */
export function HabitsScreen() {
  const { state, openHabit } = useToday();
  const open = useHabitPanel();
  const phone = useMedia(PHONE, false);
  const week = useHabitWeek();
  const [calendar, setCalendar] = useState<Point | null>(null);
  const closeCalendar = useCallback(() => setCalendar(null), []);

  // Карточка этого экрана не переходит на «Дела» открытой.
  useEffect(() => () => openHabit(null), [openHabit]);

  return (
    <>
      {/* Панель не накрывает список, а отодвигает его, так же плавно, как у задач. */}
      <div
        className={`pane min-h-full p-4 pb-24 transition-[padding] duration-240 ease-out md:h-full md:p-8 ${
          open ? "xl:pr-[calc(28rem+2rem)]" : ""
        }`}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {/* Панель остаётся открытой, пока листают дни и переходят к новой привычке. */}
          <header data-keep-peek className="flex flex-col gap-4">
            {/* Раздел уже назван в меню: заголовок только для чтения с экрана. */}
            <h1 className="sr-only">{t("Привычки")}</h1>
            <div className="flex items-center justify-between gap-2 md:items-end">
              {/* На телефоне новая привычка и настройка — капсулой справа внизу. */}
              <button
                type="button"
                onClick={() => openHabit(NEW_HABIT)}
                className="btn btn-sm max-md:hidden"
              >
                <Icon path={ICONS.plus} className="size-4" />
                {t("Новая привычка")}
              </button>
              <button
                type="button"
                aria-label={t("Настройка привычек")}
                title={t("Настройка привычек")}
                onClick={() => openHabit(HABIT_SETTINGS)}
                className="icon-btn mr-auto max-md:hidden"
              >
                <Icon path={ICONS.settings} className="size-4.5" />
              </button>
              {state.habits.length > 0 && (
                <div className="flex items-end gap-1">
                  <button
                    type="button"
                    aria-expanded={calendar !== null}
                    aria-label={t("Календарь")}
                    onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect();
                      setCalendar(calendar ? null : { x: box.left, y: box.bottom + 6 });
                    }}
                    className="flex h-7 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted transition-colors hover:bg-foreground/8 hover:text-foreground max-md:-ml-2 pointer-coarse:h-11"
                  >
                    <span className="first-letter:uppercase">
                      {monthName(week.day.slice(0, 7))}
                    </span>
                    <Icon
                      path={ICONS.next}
                      className={`size-3 transition-transform ${calendar ? "-rotate-90" : "rotate-90"}`}
                    />
                  </button>
                  {!phone && <WeekHead week={week} />}
                </div>
              )}
            </div>
            {/* На телефоне месяц раскрывается на месте ленты недель, на компьютере — рядом с кнопкой. */}
            {phone &&
              state.habits.length > 0 &&
              (calendar ? (
                <div className="group-card p-3">
                  <HabitCalendar week={week} onPick={closeCalendar} />
                </div>
              ) : (
                <WeekStrip week={week} />
              ))}
          </header>
          <HabitList week={week} />
          {/* Под списком, а не над ним: иначе он прыгал бы при каждом выборе дня. */}
          {week.day !== week.today && (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
              <span className="font-semibold text-foreground first-letter:uppercase">
                {formatDay(week.day)}
              </span>
              {hasPoints(state.prefs.pointsMode) && t("Отметка войдёт в стрик, но очков не даст")}
              <button
                type="button"
                onClick={week.reset}
                className="ml-auto rounded-lg px-2 py-1 font-semibold transition-colors hover:bg-foreground/8 hover:text-foreground pointer-coarse:min-h-11"
              >
                {t("К сегодня")}
              </button>
            </p>
          )}
          <SleepSuggestion />
          <ArchivedHabits />
        </div>
      </div>
      {calendar && !phone && (
        <Popover label={t("Календарь")} at={calendar} onClose={closeCalendar}>
          <div className="p-1.5">
            <HabitCalendar week={week} onPick={closeCalendar} />
          </div>
        </Popover>
      )}
      {phone && <HabitAdd />}
      <HabitPanel day={week.day} />
    </>
  );
}

/** Режима сна ещё нет — одна тихая строка: привычка, которую ставит сам экран сна. */
function SleepSuggestion() {
  const { state, act } = useToday();
  if (state.habits.some(({ link }) => link === "sleep")) return null;

  function add() {
    const id = crypto.randomUUID();
    const name = t("Режим сна");
    const habit = { name, link: "sleep" as const };
    act("POST", "/api/habits", { id, ...habit }, withHabit(id, habit));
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
      <button type="button" onClick={add} className="btn btn-primary btn-sm shrink-0">
        {t("Добавить")}
      </button>
    </div>
  );
}
