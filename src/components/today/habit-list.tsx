"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { SwipeRow } from "@/components/swipe-row";
import { MenuItem } from "@/components/menu";
import { Unfold } from "@/components/unfold";
import { Popover, type Point } from "@/components/popover";
import type { TodayHabit } from "@/lib/today/types";
import { StreakBadge } from "./habit-check";
import { HabitInvites, PartnerFaces, TogetherDialog, useTogether } from "./habit-together";
import { SectionHead, useSection } from "./section-head";
import { useToday } from "./today-provider";
import { NEW_HABIT } from "@/components/habits/use-habit-panel";
import { checkLocked, linkedTitle, SleepParts } from "@/components/habits/habit-sleep";
import { HabitFill, HabitPlus } from "@/components/habits/habit-fill";
import type { HabitWeek } from "@/components/habits/habit-week";
import { useHabitSkip } from "@/components/habits/use-habit-skip";
import { habitTint, partLabel } from "@/components/habits/habit-look";
import { useHabitArchive } from "@/components/habits/use-habit-archive";
import { formatRun, isRunning, periodLabel, planLabel, remindsLabel } from "./weekdays";
import { byPart } from "@/lib/rules/habit-part";
import { amountOf, tapBody } from "@/lib/rules/habit-goal";
import { progressLabel } from "@/components/habits/habit-goal";
import { isAwaited, isIdle, isSkipped } from "@/lib/rules/habit-week";

/** Привычки живут рядом с делами: здесь их отмечают, добавляют и убирают. */
/** week — на своём экране: без сворачиваемого заголовка, с неделей и отметками выбранного дня. */
export function HabitList({ week }: { week?: HabitWeek }) {
  const standalone = week !== undefined;
  const { state, act, habitId, openHabit } = useToday();
  const open = (id: string) => openHabit(habitId === id ? null : id);
  // Привычки на сегодня сверху, у кого сегодня выходной — ниже и бледнее.
  // Так же и пропущенные, и те, у кого неделя уже набрана.
  const isRest = (habit: TodayHabit) =>
    week && week.day !== week.today
      ? week.isRest(habit, week.day) || isSkipped(habit, week.day)
      : isIdle(habit, state.dayDate);
  const isDone = (habit: TodayHabit) => (week ? week.isDone(habit, week.day) : habit.done);
  // Ещё не начавшиеся и законченные видны только на своём экране.
  const shown = state.habits.filter((habit) => standalone || isRunning(habit, state.dayDate));
  const habits = shown.toSorted((a, b) => Number(isRest(a)) - Number(isRest(b)));
  // Утро, день и вечер — с заголовками, но только если время дня кому-то выбрали.
  const groups = byPart(habits);
  const rows = groups.flatMap((group) => [
    ...(groups.some(({ part }) => part) ? [{ title: partLabel(group.part) }] : []),
    ...group.habits.map((habit) => ({ habit })),
  ]);
  const due = habits.filter((habit) => habit.done || isAwaited(habit, state.dayDate));
  const [menu, setMenu] = useState<{ habit: TodayHabit; at: Point } | null>(null);
  const { archive } = useHabitArchive();
  const skip = useHabitSkip();
  const [inviting, setInviting] = useState<TodayHabit | null>(null);
  const { data: together } = useTogether();
  const [folded, toggle] = useSection("habits");
  const closed = folded && !standalone;
  const add = () => openHabit(NEW_HABIT);
  const done = due.filter((habit) => habit.done).length;

  return (
    <section aria-label={t("Привычки")} className="group-card">
      {!standalone && (
        <SectionHead
          title={t("Привычки")}
          count={due.length > 0 && `${done}/${due.length}`}
          closed={closed}
          onToggle={toggle}
        >
          {habits.length > 0 && !closed && (
            <button
              type="button"
              aria-label={t("Добавить привычку")}
              title={t("Добавить привычку")}
              onClick={add}
              className="icon-btn -mr-1"
            >
              <Icon path={ICONS.plus} />
            </button>
          )}
        </SectionHead>
      )}
      <Unfold show={!closed}>
        <ul className="flex flex-col gap-1.5">
          {together && <HabitInvites together={together} />}
          <AnimatePresence initial={false}>
            {rows.map((row) => {
              if ("title" in row) {
                return (
                  <motion.li
                    key={row.title}
                    layout="position"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    className="px-3.5 pt-4 pb-1 first:pt-2.5"
                  >
                    <h3 className="group-title">{row.title}</h3>
                  </motion.li>
                );
              }
              const { habit } = row;
              const marked = isDone(habit);
              const rest = isRest(habit);
              const locked = week ? week.isLocked(habit, week.day) : checkLocked(habit);
              const mark = () =>
                week
                  ? week.mark(habit, week.day)
                  : act("POST", `/api/habits/${habit.id}/check`, tapBody(habit));
              // Прошлый день отмечают сразу целиком, сегодняшнюю цель — по шагам.
              const isToday = !week || week.day === week.today;
              const progress =
                habit.goal && isToday ? { amount: amountOf(habit), goal: habit.goal } : undefined;
              const label = isToday ? progressLabel(habit) : null;
              // Отмечают всей строкой, карточка — через «⋯». Отмечать нечего — строка открывает карточку.
              const markLabel = marked
                ? t("Снять отметку: {0}", habit.name)
                : t("Отметить: {0}", habit.name);
              // Для чтения с экрана кнопка уже есть — вся строка.
              const plus = (
                <button
                  type="button"
                  aria-hidden
                  tabIndex={-1}
                  disabled={locked}
                  onClick={mark}
                  className="grid size-11 shrink-0 place-items-center rounded-control disabled:opacity-35"
                >
                  <HabitPlus done={marked} />
                </button>
              );
              const more = (place: string) => (
                <button
                  type="button"
                  aria-label={t("Действия: {0}", habit.name)}
                  title={t("Действия")}
                  onClick={(event) => {
                    const box = event.currentTarget.getBoundingClientRect();
                    setMenu({ habit, at: { x: box.right - 264, y: box.bottom + 4 } });
                  }}
                  className={`grid size-9 place-items-center rounded-lg text-muted opacity-0 transition group-hover:opacity-100 hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 pointer-coarse:opacity-100 ${place}`}
                >
                  <Icon path={ICONS.more} className="size-4.5 [stroke-width:1.7]" />
                </button>
              );
              return (
                <motion.li
                  key={habit.id}
                  layout="position"
                  initial={{ opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setMenu({ habit, at: { x: event.clientX, y: event.clientY } });
                  }}
                  data-selected={habitId === habit.id || undefined}
                  style={habitTint(habit.color)}
                  className={`group relative isolate overflow-hidden rounded-control bg-foreground/3 transition duration-200 hover:bg-foreground/6 active:scale-99 ${habitId === habit.id ? "ring-1 ring-done/60 ring-inset" : ""} ${rest && !marked ? "text-muted" : ""}`}
                >
                  <HabitFill
                    share={marked ? 1 : progress ? Math.min(1, progress.amount / progress.goal) : 0}
                  />
                  <SwipeRow
                    right={
                      locked
                        ? []
                        : [
                            {
                              label: marked
                                ? t("Снять")
                                : progress
                                  ? `+${habit.step ?? 1}`
                                  : t("Сделано"),
                              icon: marked ? ICONS.cross : ICONS.check,
                              tone: marked ? "quiet" : "done",
                              run: mark,
                            },
                          ]
                    }
                    left={[
                      {
                        label: t("Открыть"),
                        icon: ICONS.expand,
                        tone: "primary",
                        run: () => openHabit(habit.id),
                      },
                    ]}
                  >
                    {!standalone && plus}
                    <button
                      type="button"
                      aria-pressed={locked ? undefined : marked}
                      aria-label={locked ? undefined : markLabel}
                      title={linkedTitle(habit, state.dayDate)}
                      onClick={locked ? () => open(habit.id) : mark}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-control text-left ${standalone ? "py-2.5 pr-3 pl-1.5" : "py-3 pr-3 pl-1 pointer-fine:group-hover:pr-10"}`}
                    >
                      {standalone && (
                        // Нет смайлика — первая буква.
                        <span
                          aria-hidden
                          className={`grid size-10 shrink-0 place-items-center ${habit.emoji ? "" : "font-bold text-done uppercase"} ${rest && !marked ? "opacity-50" : ""}`}
                        >
                          {habit.emoji ? (
                            <span className="emoji-mark text-2xl/none">{habit.emoji}</span>
                          ) : (
                            [...habit.name][0]
                          )}
                        </span>
                      )}
                      {standalone ? (
                        // На своём экране под названием — дни или сон, срок, напоминания и друзья.
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="truncate">{habit.name}</span>
                          <span className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted">
                            {label && <span className="shrink-0 tabular-nums">{label}</span>}
                            {habit.link ? (
                              <SleepParts link={habit.link} />
                            ) : (
                              <span className="truncate tabular-nums">
                                {!isToday && isSkipped(habit, week.day)
                                  ? t("Пропуск")
                                  : planLabel(habit, state.dayDate)}
                              </span>
                            )}
                            {periodLabel(habit, state.dayDate) && (
                              <span className="shrink-0 tabular-nums">
                                {periodLabel(habit, state.dayDate)}
                              </span>
                            )}
                            {remindsLabel(habit) && (
                              <span className="flex shrink-0 items-center gap-1 tabular-nums">
                                <Icon path={ICONS.bell} className="size-3" />
                                {remindsLabel(habit)}
                              </span>
                            )}
                            {/* Друзья — в тихой строке, а не пятном посреди строки. */}
                            {together?.partners[habit.id] && (
                              <PartnerFaces partners={together.partners[habit.id]} small />
                            )}
                          </span>
                        </span>
                      ) : (
                        <>
                          <span className="truncate">{habit.name}</span>
                          {habit.emoji && (
                            <span
                              aria-hidden
                              className={`emoji-mark shrink-0 text-lg/none ${rest && !marked ? "opacity-50" : ""}`}
                            >
                              {habit.emoji}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                    {!standalone && (
                      <>
                        {/* Места не занимает: под мышью встаёт в пустое слева от остального, как у задач. */}
                        <span className="relative w-0 shrink-0 pointer-coarse:order-last pointer-coarse:w-auto">
                          {more(
                            "absolute top-1/2 right-1 -translate-y-1/2 pointer-coarse:static pointer-coarse:mr-1 pointer-coarse:translate-y-0",
                          )}
                        </span>
                        <button
                          type="button"
                          aria-hidden
                          tabIndex={-1}
                          onClick={locked ? () => open(habit.id) : mark}
                          className="flex shrink-0 items-center gap-3 self-stretch pr-3 empty:hidden"
                        >
                          {label && (
                            <span className="shrink-0 text-xs text-muted tabular-nums">
                              {label}
                            </span>
                          )}
                          {habit.link ? (
                            <SleepParts link={habit.link} className="shrink-0 max-sm:hidden" />
                          ) : (
                            (habit.weekdays || skip.skipped(habit)) && (
                              <span
                                className={`shrink-0 text-xs text-muted tabular-nums ${skip.skipped(habit) ? "" : "max-sm:hidden"}`}
                              >
                                {planLabel(habit, state.dayDate)}
                              </span>
                            )
                          )}
                          {together?.partners[habit.id] && (
                            <PartnerFaces partners={together.partners[habit.id]} />
                          )}
                        </button>
                      </>
                    )}
                    {/* На своём экране под мышью на месте стрика встаёт кнопка действий. */}
                    <span
                      className={`flex shrink-0 justify-end ${standalone ? "pr-1 transition-opacity duration-150 pointer-fine:min-w-10 pointer-fine:group-hover:opacity-0 pointer-fine:group-focus-within:opacity-0" : "pr-3.5 empty:hidden"}`}
                    >
                      {habit.streak > 0 && (
                        <StreakBadge
                          streak={habit.streak}
                          label={`${t("Подряд")}: ${formatRun(habit, habit.streak)}`}
                        />
                      )}
                    </span>
                    {standalone &&
                      more(
                        "absolute top-1/2 right-11 -translate-y-1/2 pointer-coarse:static pointer-coarse:mr-1 pointer-coarse:translate-y-0",
                      )}
                    {standalone && plus}
                  </SwipeRow>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      </Unfold>
      {habits.length === 0 && !closed && (
        <button
          type="button"
          onClick={add}
          className="flex w-full items-center rounded-control text-left text-muted transition-colors hover:bg-foreground/5 hover:text-foreground"
        >
          <span aria-hidden className="grid size-11 shrink-0 place-items-center pl-0.5">
            <Icon path={ICONS.plus} className="size-4.5" />
          </span>
          {t("Добавить привычку")}
        </button>
      )}
      {menu && (
        <Popover
          label={t("Действия: {0}", menu.habit.name)}
          at={menu.at}
          onClose={() => setMenu(null)}
        >
          <p className="px-3 pt-1.5 pb-1 text-sm text-muted">
            {t("Подряд {0}, рекорд {1}", menu.habit.streak, menu.habit.best)}
          </p>
          <MenuItem
            selected={false}
            onSelect={() => {
              open(menu.habit.id);
              setMenu(null);
            }}
          >
            <Icon path={ICONS.expand} className="size-4.5 text-muted" />
            {t("Открыть")}
          </MenuItem>
          <MenuItem
            selected={false}
            onSelect={() => {
              openHabit(menu.habit.id, "setup");
              setMenu(null);
            }}
          >
            <Icon path={ICONS.edit} className="size-4.5 text-muted" />
            {t("Изменить")}
          </MenuItem>
          {skip.offered(menu.habit) && (skip.skipped(menu.habit) || skip.left(menu.habit) > 0) && (
            <MenuItem
              selected={false}
              onSelect={() => {
                skip.toggle(menu.habit);
                setMenu(null);
              }}
            >
              <Icon path={ICONS.pause} className="size-4.5 text-muted" />
              {skip.skipped(menu.habit) ? t("Не пропускать") : t("Пропустить сегодня")}
              {!skip.skipped(menu.habit) && (
                <span className="ml-auto text-sm text-muted tabular-nums">
                  {t("ещё {0}", skip.left(menu.habit))}
                </span>
              )}
            </MenuItem>
          )}
          {together && (
            <MenuItem
              selected={false}
              onSelect={() => {
                setInviting(menu.habit);
                setMenu(null);
              }}
            >
              <Icon path={ICONS.people} className="size-4.5 text-muted" />
              {together.shared.includes(menu.habit.id) ? t("Кто со мной") : t("Делать с другом")}
            </MenuItem>
          )}
          <MenuItem
            selected={false}
            onSelect={() => {
              archive(menu.habit);
              setMenu(null);
            }}
          >
            <Icon path={ICONS.archive} className="size-4.5 text-muted" />
            {t("В архив")}
          </MenuItem>
        </Popover>
      )}
      {inviting && together && (
        <TogetherDialog habit={inviting} together={together} onClose={() => setInviting(null)} />
      )}
    </section>
  );
}
