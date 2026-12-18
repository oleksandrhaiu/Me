"use client";

import { t } from "@/lib/i18n";
import { formatDays } from "@/components/people/streak";
import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Modal } from "@/components/modal";
import { Popover, type Point } from "@/components/popover";
import { HABIT_POINTS, MAX_HABIT_POINTS } from "@/lib/rules/points";
import { withHabit, withoutHabit } from "@/lib/rules/optimistic";
import type { TodayHabit } from "@/lib/today/types";
import { Check } from "./check";
import { HabitInvites, PartnerFaces, TogetherDialog, useTogether } from "./habit-together";
import { PointsMark } from "./difficulty";
import { SectionHead, useSection } from "./section-head";
import { useToday } from "./today-provider";

/** Привычки живут рядом с делами: здесь их отмечают, добавляют и убирают. */
export function HabitList() {
  const { state, act } = useToday();
  const { habits } = state;
  const [menu, setMenu] = useState<{ habit: TodayHabit; at: Point } | null>(null);
  const [removing, setRemoving] = useState<TodayHabit | null>(null);
  const [inviting, setInviting] = useState<TodayHabit | null>(null);
  const { data: together } = useTogether();
  const [closed, toggle] = useSection("habits");
  const [adding, setAdding] = useState(false);
  const writing = adding || habits.length === 0;
  const done = habits.filter((habit) => habit.done).length;

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("habit")).trim();
    if (!name) return;
    const id = crypto.randomUUID();
    act("POST", "/api/habits", { id, name }, withHabit(id, name));
    form.reset();
  }

  return (
    <section aria-label={t("Привычки")}>
      <SectionHead
        title={t("Привычки")}
        count={habits.length > 0 && `${done}/${habits.length}`}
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
                className="row-line group flex items-center rounded-control transition-colors hover:bg-white/5"
              >
                <button
                  type="button"
                  aria-pressed={habit.done}
                  onClick={() =>
                    act("POST", `/api/habits/${habit.id}/check`, { done: !habit.done })
                  }
                  className="group/check flex min-w-0 flex-1 items-center gap-3 rounded-control py-3 pr-3 pl-3.5 text-left"
                >
                  <Check round done={habit.done} />
                  <span
                    className={`min-w-0 flex-1 truncate transition-colors duration-200 ${habit.done ? "text-muted" : ""}`}
                  >
                    {habit.name}
                  </span>
                  {together?.partners[habit.id] && (
                    <PartnerFaces partners={together.partners[habit.id]} />
                  )}
                  {habit.streak > 0 && (
                    <span title={t("Дней подряд")} className="text-xs text-muted tabular-nums">
                      {formatDays(habit.streak)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={t("Действия: {0}", habit.name)}
                  title={t("Действия")}
                  onClick={(event) => {
                    const box = event.currentTarget.getBoundingClientRect();
                    setMenu({ habit, at: { x: box.right - 264, y: box.bottom + 4 } });
                  }}
                  className="absolute right-12 grid size-9 place-items-center rounded-lg bg-raised text-muted opacity-0 transition group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 pointer-coarse:static pointer-coarse:mr-1 pointer-coarse:bg-transparent pointer-coarse:opacity-100"
                >
                  <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
                </button>
                <span className="pr-3.5">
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
        <form onSubmit={add}>
          <input
            name="habit"
            aria-label={t("Новая привычка")}
            placeholder={t("Например, зарядка")}
            autoFocus={adding}
            onBlur={(event) => !event.target.value.trim() && setAdding(false)}
            onKeyDown={(event) => event.key === "Escape" && setAdding(false)}
            maxLength={60}
            autoComplete="off"
            enterKeyHint="done"
            className="w-full rounded-control bg-transparent px-3.5 py-3 outline-none transition-colors placeholder:text-muted hover:bg-white/5 focus:bg-white/6"
          />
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
              setRemoving(menu.habit);
              setMenu(null);
            }}
          >
            <Icon path={ICONS.trash} className="size-4.5 text-danger" />
            <span className="text-danger">{t("Убрать")}</span>
          </MenuItem>
        </Popover>
      )}
      {inviting && together && (
        <TogetherDialog habit={inviting} together={together} onClose={() => setInviting(null)} />
      )}
      {removing && (
        <Modal title={t("Убрать «{0}»?", removing.name)} onClose={() => setRemoving(null)}>
          <p className="mt-2 text-muted">{t("Привычка исчезнет из списка вместе со стриком.")}</p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setRemoving(null)} className="btn flex-1 py-3">
              {t("Оставить")}
            </button>
            <button
              type="button"
              onClick={() => {
                act("DELETE", `/api/habits/${removing.id}`, undefined, withoutHabit(removing.id));
                setRemoving(null);
              }}
              className="btn flex-1 py-3 text-danger"
            >
              {t("Убрать")}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
