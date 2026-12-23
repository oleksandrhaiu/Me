"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import type { Point } from "@/components/popover";
import { CHOICES, currentChoice } from "@/components/state-choices";
import { addDays } from "@/lib/rules/time";
import { DayWidget } from "./day-widget";
import { formatDay } from "./format";
import { HabitList } from "./habit-list";
import { ListDialog } from "./list-dialog";
import { homeOf, listInfo, tabNote } from "./lists";
import { TaskAdd } from "./task-add";
import { MobileAdd } from "./mobile-add";
import { setSheet } from "@/components/shell/browse";
import { PHONE, useMedia } from "@/components/use-media";
import { TaskDetail, TaskPeek } from "./task-detail";
import { BulkMenu, PickedBar } from "./bulk-menu";
import { HabitDetail } from "./habit-detail";
import { useTogether } from "./habit-together";
import { TaskList } from "./task-list";
import { TaskMenu } from "./task-menu";
import { useToday } from "./today-provider";

export function TodayScreen() {
  const {
    state,
    list,
    setList,
    selectedId,
    openTask,
    habitId,
    openHabit,
    picked,
    setPicked,
    showToast,
  } = useToday();
  const [bulk, setBulk] = useState<Point | null>(null);
  const [menu, setMenu] = useState<{ id: string; at: Point } | null>(null);
  const [editing, setEditing] = useState(false);
  const [wide, setWide] = useState(false);
  const { dayDate, tasks } = state;
  const choice = currentChoice(state);
  const mood = CHOICES[choice];
  const showDate = state.prefs.dateInToday;
  const showMode = choice !== "usual" && state.prefs.modeInToday;
  const find = (id: string | null | undefined) =>
    tasks.find((task) => task.id === id && !task.archived);
  const selected = find(selectedId);
  const habit = state.habits.find(({ id }) => id === habitId);
  const { data: together } = useTogether();
  const menuTask = find(menu?.id);
  const own = state.lists.find(({ id }) => list === `list:${id}`);
  const defaultDay = list === "today" ? dayDate : list === "upcoming" ? addDays(dayDate, 1) : null;

  const phone = useMedia(PHONE, false);

  const close = useCallback(() => {
    openTask(null);
    openHabit(null);
  }, [openTask, openHabit]);
  // Правая кнопка по одному из выбранных — меню для всех, по другому делу — выбор снимается.
  const openMenu = useCallback(
    (id: string, at: Point) => {
      if (picked.length > 1 && picked.includes(id)) return setBulk(at);
      if (picked.length) setPicked([]);
      setMenu({ id, at });
    },
    [picked, setPicked],
  );
  const closeMenu = useCallback(() => setMenu(null), []);

  // Ссылка на дело: /?task=… открывает его сбоку.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("task");
    if (!id) return;
    window.history.replaceState(null, "", "/");
    const task = tasks.find((item) => item.id === id && !item.archived);
    if (!task) {
      showToast({ id: "link", title: t("Задачи уже нет в списках"), tone: "error" });
      return;
    }
    setList(homeOf(task, dayDate));
    openTask(id);
  }, [tasks, dayDate, setList, openTask, showToast]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return close();
      const typing = (event.target as HTMLElement).closest(
        "input, textarea, dialog, [contenteditable]",
      );
      // N — новое дело. По коду клавиши, чтобы работало и в русской раскладке.
      if (event.code !== "KeyN" || typing || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      document.querySelector<HTMLTextAreaElement>("textarea[name=title]")?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  return (
    <>
      {/* Открытое дело не накрывает список, а отодвигает его. */}
      <div
        className={`pane p-4 pb-40 transition-[padding] duration-240 ease-out md:h-full md:p-8 md:pb-28 ${
          selected || habit ? "xl:pr-[calc(28rem+2rem)]" : ""
        }`}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <header className="relative flex flex-col gap-2 pb-2">
            <div className="flex items-center gap-1.5">
              {phone ? (
                // На телефоне списки открывает сам заголовок.
                <h1 className="screen-title min-w-0">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    title={t("Списки задач")}
                    onClick={() => setSheet("lists")}
                    className="-my-1.5 flex min-h-11 max-w-full items-center gap-2 transition active:opacity-60"
                  >
                    <span className="min-w-0 truncate">{listInfo(list, state.lists).label}</span>
                    <Icon
                      path={ICONS.next}
                      className="size-4.5 rotate-90 text-muted [stroke-width:2]"
                    />
                  </button>
                </h1>
              ) : (
                <h1 className="screen-title min-w-0 truncate">
                  {listInfo(list, state.lists).label}
                </h1>
              )}
              {own && (
                <button
                  type="button"
                  aria-label={t("Изменить список")}
                  title={t("Изменить список")}
                  onClick={() => setEditing(true)}
                  className="icon-btn"
                >
                  <Icon path={ICONS.more} className="size-4.5 [stroke-width:1.7]" />
                </button>
              )}
            </div>
            {list === "today" ? (
              // Дата и режим — по желанию, в настройках «Дела». По умолчанию здесь только дела.
              (showDate || showMode || state.sidebar.notes.today) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  {showDate && (
                    <span className="inline-block first-letter:uppercase">
                      {formatDay(dayDate)}
                    </span>
                  )}
                  {/* Обычный день не пишем: вход в «Состояние» — в «Обзоре» и в колонке слева. */}
                  {showMode && (
                    <Link
                      href="/state"
                      className="flex items-center gap-1.5 rounded-full bg-foreground/6 px-3 py-1 font-semibold transition-colors hover:bg-foreground/12 hover:text-foreground pointer-coarse:py-2"
                    >
                      <Icon path={mood.icon} className="size-4" />
                      {mood.label}
                    </Link>
                  )}
                  {state.sidebar.notes.today && (
                    <p className="w-full">{state.sidebar.notes.today}</p>
                  )}
                </div>
              )
            ) : (
              <p className="text-sm text-muted">{tabNote(list, state)}</p>
            )}
          </header>
          {/* Новый ключ возвращает форме дату выбранного списка. На телефоне поле — плашка снизу. */}
          {phone ? (
            <MobileAdd
              key={`${list}-${dayDate}`}
              // Открыта карточка дела или привычки — круглая «+» её не перекрывает.
              hidden={Boolean(selected || habit)}
              defaultDay={defaultDay}
              listId={own?.id ?? null}
              tags={list.startsWith("tag:") ? [list.slice(4)] : []}
            />
          ) : (
            <TaskAdd
              key={`${list}-${dayDate}`}
              defaultDay={defaultDay}
              listId={own?.id ?? null}
              tags={list.startsWith("tag:") ? [list.slice(4)] : []}
            />
          )}
          <TaskList onMenu={openMenu}>
            {list === "today" && state.prefs.habitsInToday && <HabitList />}
          </TaskList>
        </div>
      </div>

      <DayWidget />

      <AnimatePresence>
        {selected && (
          <TaskPeek key="peek" wide={wide} onClose={close}>
            <TaskDetail
              key={selected.id}
              task={selected}
              wide={wide}
              onWide={() => setWide(!wide)}
              onClose={close}
              onMenu={openMenu}
            />
          </TaskPeek>
        )}
        {habit && !selected && (
          <TaskPeek key="habit" label={t("Привычка")} onClose={close}>
            <HabitDetail key={habit.id} habit={habit} together={together} onClose={close} />
          </TaskPeek>
        )}
      </AnimatePresence>
      <PickedBar onMenu={setBulk} />
      {bulk && <BulkMenu at={bulk} onClose={() => setBulk(null)} />}
      {menu && menuTask && (
        <TaskMenu key={menu.id} task={menuTask} at={menu.at} onClose={closeMenu} />
      )}
      {editing && own && (
        <ListDialog target={{ kind: "list", item: own }} onClose={() => setEditing(false)} />
      )}
    </>
  );
}
