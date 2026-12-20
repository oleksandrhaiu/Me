"use client";

import { t } from "@/lib/i18n";
import { formatDays } from "@/components/people/streak";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { HABIT_POINTS, MAX_HABIT_POINTS } from "@/lib/rules/points";
import { withHabit, withoutHabit } from "@/lib/rules/optimistic";
import type { Weekdays } from "@/lib/rules/habit-days";
import type { TodayHabit } from "@/lib/today/types";
import { HabitCheck, StreakBadge } from "./habit-check";
import { HabitInvites, PartnerFaces, TogetherDialog, useTogether } from "./habit-together";
import { PointsMark } from "./difficulty";
import { SectionHead, useSection } from "./section-head";
import { useToday } from "./today-provider";
import {
  checkLocked,
  linkedTitle,
  SleepParts,
  WeekCells,
  weekScore,
} from "@/components/habits/habit-sleep";
import { weekdaysLabel, WeekdayPicker } from "./weekdays";

/** Привычки живут рядом с делами: здесь их отмечают, добавляют и убирают. */
/** standalone — на своём экране: без сворачиваемого заголовка, поле новой привычки всегда внизу. */
export function HabitList({ standalone = false }: { standalone?: boolean }) {
  const { state, act, habitId, openHabit } = useToday();
  const open = (id: string) => openHabit(habitId === id ? null : id);
  // Привычки на сегодня сверху, у кого сегодня выходной — ниже и бледнее.
  const habits = state.habits.toSorted((a, b) => Number(a.rest) - Number(b.rest));
  const due = habits.filter((habit) => !habit.rest);
  const [menu, setMenu] = useState<{ habit: TodayHabit; at: Point } | null>(null);
  const [inviting, setInviting] = useState<TodayHabit | null>(null);
  const { data: together } = useTogether();
  const [folded, toggle] = useSection("habits");
  const closed = folded && !standalone;
  // В «Сегодня» справа кружок очков, под мышью на его месте кнопка действий.
  const scored = state.prefs.pointsMode === "points" && !standalone;
  const [adding, setAdding] = useState(false);
  const writing = standalone || adding || habits.length === 0;
  const done = due.filter((habit) => habit.done).length;
  const [weekdays, setWeekdays] = useState<Weekdays>(null);
  const [typing, setTyping] = useState(false);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("habit")).trim();
    if (!name) return;
    const id = crypto.randomUUID();
    act("POST", "/api/habits", { id, name, weekdays }, withHabit(id, name, weekdays));
    form.reset();
    setWeekdays(null);
  }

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
              onClick={() => setAdding(!adding)}
              className="-mr-1 grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
            >
              <Icon path={ICONS.plus} />
            </button>
          )}
        </SectionHead>
      )}
      {!closed && (
        <ul>
          {together && <HabitInvites together={together} />}
          <AnimatePresence initial={false}>
            {habits.map((habit) => (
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
                className={`row-line group flex items-center rounded-control transition-colors duration-500 ${habitId === habit.id ? "bg-primary/15" : habit.done ? "bg-success/4 hover:bg-white/5" : "hover:bg-white/5"} ${habit.rest ? "text-muted" : ""}`}
              >
                <button
                  type="button"
                  aria-pressed={habit.done}
                  aria-label={
                    habit.done
                      ? t("Снять отметку: {0}", habit.name)
                      : t("Отметить: {0}", habit.name)
                  }
                  title={linkedTitle(habit)}
                  disabled={checkLocked(habit)}
                  onClick={() =>
                    act("POST", `/api/habits/${habit.id}/check`, { done: !habit.done })
                  }
                  className="group/check grid size-11 shrink-0 place-items-center rounded-control pl-0.5 disabled:opacity-35"
                >
                  <HabitCheck done={habit.done} />
                </button>
                <button
                  type="button"
                  onClick={() => open(habit.id)}
                  className={`flex min-w-0 flex-1 items-center gap-3 rounded-control pr-3 text-left ${standalone ? "py-2.5" : "py-3"}`}
                >
                  {standalone ? (
                    // На своём экране под названием дни или сон, а на телефоне ещё и неделя точками.
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span
                        className={`truncate transition-colors duration-200 ${habit.done ? "text-muted" : ""}`}
                      >
                        {habit.name}
                      </span>
                      <span className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted">
                        {habit.link ? (
                          <SleepParts link={habit.link} />
                        ) : (
                          <span className="truncate">{weekdaysLabel(habit.weekdays)}</span>
                        )}
                        <span className="tabular-nums md:hidden" title={t("За неделю")}>
                          {weekScore(habit, state.dayDate)}
                        </span>
                        {/* На телефоне друзья — в тихой строке, а не пятном посреди строки. */}
                        {together?.partners[habit.id] && (
                          <span className="md:hidden">
                            <PartnerFaces partners={together.partners[habit.id]} small />
                          </span>
                        )}
                      </span>
                    </span>
                  ) : (
                    <>
                      <span
                        className={`min-w-0 flex-1 truncate transition-colors duration-200 ${habit.done ? "text-muted" : ""}`}
                      >
                        {habit.name}
                      </span>
                      {habit.link ? (
                        <SleepParts link={habit.link} className="shrink-0 max-sm:hidden" />
                      ) : (
                        habit.weekdays && (
                          <span className="shrink-0 text-xs text-muted">
                            {weekdaysLabel(habit.weekdays)}
                          </span>
                        )
                      )}
                    </>
                  )}
                  {together?.partners[habit.id] && (
                    <span className={standalone ? "max-md:hidden" : "contents"}>
                      <PartnerFaces partners={together.partners[habit.id]} />
                    </span>
                  )}
                  {standalone && (
                    <span className="max-md:hidden">
                      <WeekCells habit={habit} />
                    </span>
                  )}
                  <span className={standalone ? "flex shrink-0 justify-end md:w-12" : "contents"}>
                    {habit.streak > 0 && (
                      <StreakBadge
                        streak={habit.streak}
                        label={`${t("Дней подряд")}: ${formatDays(habit.streak)}`}
                      />
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={t("Действия: {0}", habit.name)}
                  title={t("Действия")}
                  onClick={(event) => {
                    const box = event.currentTarget.getBoundingClientRect();
                    setMenu({ habit, at: { x: box.right - 264, y: box.bottom + 4 } });
                  }}
                  // Как у дел: под мышью кнопка встаёт на место кружка очков и ничего не закрывает.
                  className={`absolute grid size-9 ${scored ? "right-2.5" : "right-2 bg-raised"} place-items-center rounded-lg text-muted opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-foreground focus-visible:opacity-100 pointer-coarse:static pointer-coarse:mr-1 pointer-coarse:bg-transparent pointer-coarse:opacity-100`}
                >
                  <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
                </button>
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
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {writing && !closed && (
        <form
          // На своём экране телефона новую привычку добавляют круглой «+» (habits/habit-add.tsx).
          className={standalone ? "max-md:hidden" : undefined}
          onSubmit={add}
          onFocus={() => setTyping(true)}
          // Дни выбирают кнопками под полем: уход фокуса на них форму не закрывает.
          onBlur={(event) => {
            const form = event.currentTarget;
            if (form.contains(event.relatedTarget)) return;
            setTyping(false);
            const field = form.elements.namedItem("habit") as HTMLInputElement;
            if (!field.value.trim()) setAdding(false);
          }}
        >
          <div className="flex items-center rounded-control transition-colors hover:bg-white/5 focus-within:bg-white/6">
            {/* Плюс стоит в колонке кружков, текст — в колонке названий. */}
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center pl-0.5 text-muted"
            >
              <Icon path={ICONS.plus} className="size-4.5" />
            </span>
            <input
              name="habit"
              aria-label={t("Новая привычка")}
              placeholder={t("Добавить привычку")}
              autoFocus={adding}
              onKeyDown={(event) => event.key === "Escape" && setAdding(false)}
              maxLength={60}
              autoComplete="off"
              enterKeyHint="done"
              className="min-w-0 flex-1 bg-transparent py-3 pr-3.5 outline-none placeholder:text-muted"
            />
          </div>
          <AnimatePresence initial={false}>
            {typing && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
                className="overflow-hidden"
              >
                {/* Safari не даёт кнопкам фокус: без preventDefault поле теряло бы его и дни прятались. */}
                <div
                  onMouseDown={(event) => event.preventDefault()}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 pb-3 pl-11"
                >
                  <WeekdayPicker value={weekdays} onChange={setWeekdays} />
                  <span className="text-sm text-muted">{weekdaysLabel(weekdays)}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </form>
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
          {together && (
            <MenuItem
              selected={false}
              onSelect={() => {
                setInviting(menu.habit);
                setMenu(null);
              }}
            >
              <Icon path={ICONS.people} className="size-4.5 text-muted" />
              {together.shared.includes(menu.habit.id) ? t("Кто со мной") : t("Делать с друзьями")}
            </MenuItem>
          )}
          <MenuItem
            selected={false}
            onSelect={() => {
              act(
                "PATCH",
                `/api/habits/${menu.habit.id}`,
                { active: false },
                withoutHabit(menu.habit.id),
              );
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
