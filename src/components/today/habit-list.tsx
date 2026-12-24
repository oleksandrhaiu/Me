"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { SwipeRow } from "@/components/swipe-row";
import { PHONE, useMedia } from "@/components/use-media";
import { MenuItem } from "@/components/menu";
import { Unfold } from "@/components/unfold";
import { Popover, type Point } from "@/components/popover";
import { HABIT_POINTS, MAX_HABIT_POINTS } from "@/lib/rules/points";
import type { TodayHabit } from "@/lib/today/types";
import { HabitCheck, StreakBadge } from "./habit-check";
import { HabitInvites, PartnerFaces, TogetherDialog, useTogether } from "./habit-together";
import { PointsMark } from "./difficulty";
import { SectionHead, useSection } from "./section-head";
import { useToday } from "./today-provider";
import { NEW_HABIT } from "@/components/habits/use-habit-panel";
import { checkLocked, linkedTitle, SleepParts } from "@/components/habits/habit-sleep";
import { WeekCells, type HabitWeek } from "@/components/habits/habit-week";
import { useHabitSkip } from "@/components/habits/use-habit-skip";
import { habitTint, partLabel } from "@/components/habits/habit-look";
import { useHabitArchive } from "@/components/habits/use-habit-archive";
import { formatRun, isRunning, periodLabel, planLabel, remindsLabel } from "./weekdays";
import { byPart } from "@/lib/rules/habit-part";
import { amountOf, tapBody } from "@/lib/rules/habit-goal";
import { progressLabel } from "@/components/habits/habit-goal";
import { isAwaited, isIdle, isSkipped } from "@/lib/rules/habit-week";
import { hasPoints } from "@/lib/rules/prefs";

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
  // Пальцем отмечают всей строкой, карточка — через «⋯».
  const phone = useMedia(PHONE, false);
  const [folded, toggle] = useSection("habits");
  const closed = folded && !standalone;
  // В «Сегодня» справа кружок очков, под мышью на его месте кнопка действий.
  const scored = hasPoints(state.prefs.pointsMode) && !standalone;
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
        <ul>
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
              const byRow = phone && !locked;
              const markLabel = marked
                ? t("Снять отметку: {0}", habit.name)
                : t("Отметить: {0}", habit.name);
              // В «Сегодня» отметка слева, как у задач. На своём экране — справа: на телефоне кнопкой,
              // на компьютере кольцом прямо в неделе (WeekCells).
              const checkButton = (
                <button
                  type="button"
                  aria-pressed={marked}
                  aria-label={markLabel}
                  title={linkedTitle(habit, state.dayDate)}
                  disabled={locked}
                  onClick={mark}
                  className={`group/check grid size-11 shrink-0 place-items-center rounded-control disabled:opacity-35 ${standalone ? "mr-1.5 md:hidden" : "pl-0.5"}`}
                >
                  <HabitCheck done={marked} progress={progress} />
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
                  className={`row-line group rounded-control transition-colors duration-500 ${habitId === habit.id ? "bg-primary/15" : "hover:bg-foreground/5"} ${rest ? "text-muted" : ""}`}
                >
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
                    {!standalone && checkButton}
                    <button
                      type="button"
                      aria-pressed={byRow ? marked : undefined}
                      aria-label={byRow ? markLabel : undefined}
                      onClick={byRow ? mark : () => open(habit.id)}
                      className={`flex min-w-0 flex-1 items-center gap-3 rounded-control pr-3 text-left ${standalone ? "py-2.5 pl-3" : "py-3"}`}
                    >
                      {standalone ? (
                        // Смайлик на цвете привычки, как в карточке. Нет смайлика — первая буква.
                        <span
                          aria-hidden
                          className={`grid size-10 shrink-0 place-items-center rounded-full bg-done/12 leading-none transition-opacity duration-200 ${habit.emoji ? "text-xl" : "font-bold text-done uppercase"} ${marked || rest ? "opacity-50" : ""}`}
                        >
                          {habit.emoji ?? [...habit.name][0]}
                        </span>
                      ) : (
                        habit.emoji && (
                          <span
                            aria-hidden
                            className={`shrink-0 text-lg leading-none transition-opacity duration-200 ${marked || rest ? "opacity-50" : ""}`}
                          >
                            {habit.emoji}
                          </span>
                        )
                      )}
                      {standalone ? (
                        // На своём экране под названием дни или сон, а на телефоне ещё и неделя точками.
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span
                            className={`truncate transition-colors duration-200 ${marked ? "text-muted" : ""}`}
                          >
                            {habit.name}
                          </span>
                          <span className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted">
                            {label && <span className="shrink-0 tabular-nums">{label}</span>}
                            {habit.link ? (
                              <SleepParts link={habit.link} />
                            ) : (
                              <span className="truncate tabular-nums">
                                {planLabel(habit, state.dayDate)}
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
                          <span
                            className={`min-w-0 flex-1 truncate transition-colors duration-200 ${marked ? "text-muted" : ""}`}
                          >
                            {habit.name}
                          </span>
                          {label && (
                            <span className="shrink-0 text-xs text-muted tabular-nums">
                              {label}
                            </span>
                          )}
                          {habit.link ? (
                            <SleepParts link={habit.link} className="shrink-0 max-sm:hidden" />
                          ) : (
                            (habit.weekdays || skip.skipped(habit)) && (
                              <span className="shrink-0 text-xs text-muted tabular-nums">
                                {planLabel(habit, state.dayDate)}
                              </span>
                            )
                          )}
                        </>
                      )}
                      {!standalone && together?.partners[habit.id] && (
                        <PartnerFaces partners={together.partners[habit.id]} />
                      )}
                    </button>
                    {week && (
                      <div className="shrink-0 max-md:hidden">
                        <WeekCells habit={habit} week={week} />
                      </div>
                    )}
                    {/* Под мышью на месте стрика встаёт кнопка действий: вдвоём они там не помещаются. */}
                    <span
                      className={`flex shrink-0 justify-end transition-opacity duration-150 ${
                        standalone
                          ? "pr-3 md:w-15 pointer-fine:group-hover:opacity-0 pointer-fine:group-focus-within:opacity-0"
                          : "pr-3 empty:hidden"
                      }`}
                    >
                      {habit.streak > 0 && (
                        <StreakBadge
                          streak={habit.streak}
                          label={`${t("Подряд")}: ${formatRun(habit, habit.streak)}`}
                        />
                      )}
                    </span>
                    <button
                      type="button"
                      aria-label={t("Действия: {0}", habit.name)}
                      title={t("Действия")}
                      onClick={(event) => {
                        const box = event.currentTarget.getBoundingClientRect();
                        setMenu({ habit, at: { x: box.right - 264, y: box.bottom + 4 } });
                      }}
                      // Как у дел: под мышью кнопка встаёт на место кружка очков и ничего не закрывает.
                      className={`absolute grid size-9 ${scored || standalone ? "right-2.5" : "right-2"} place-items-center rounded-lg text-muted opacity-0 transition group-hover:opacity-100 hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 pointer-coarse:static pointer-coarse:mr-1 pointer-coarse:opacity-100`}
                    >
                      <Icon path={ICONS.more} className="size-4.5 [stroke-width:1.7]" />
                    </button>
                    {standalone && checkButton}
                    <span
                      className={
                        scored
                          ? "pr-3.5 transition-opacity duration-150 pointer-fine:group-hover:opacity-0 pointer-fine:group-focus-within:opacity-0"
                          : "hidden"
                      }
                    >
                      <PointsMark
                        label={t("Привычка, до {0} в день", MAX_HABIT_POINTS)}
                        points={HABIT_POINTS}
                        done={habit.done}
                      />
                    </span>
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
