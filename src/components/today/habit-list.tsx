"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Modal } from "@/components/modal";
import { Popover, type Point } from "@/components/popover";
import { withHabit, withoutHabit } from "@/lib/rules/optimistic";
import type { TodayHabit } from "@/lib/today/types";
import { Check } from "./check";
import { useToday } from "./today-provider";

/** Привычки живут рядом с делами: здесь их отмечают, добавляют и убирают. */
export function HabitList() {
  const { state, act } = useToday();
  const { habits } = state;
  const [menu, setMenu] = useState<{ habit: TodayHabit; at: Point } | null>(null);
  const [removing, setRemoving] = useState<TodayHabit | null>(null);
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
    <section
      aria-label="Привычки"
      className="mt-3 flex flex-col gap-1 border-t border-white/10 pt-6"
    >
      <div className="flex items-baseline justify-between gap-4 px-3.5 pb-1">
        <h2 className="font-bold">Привычки</h2>
        {habits.length > 0 && (
          <p className="font-mono text-sm text-muted tabular-nums">
            {done}/{habits.length}
          </p>
        )}
      </div>
      <ul>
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
                onClick={() => act("POST", `/api/habits/${habit.id}/check`, { done: !habit.done })}
                className="group/check flex min-w-0 flex-1 items-center gap-3 rounded-control px-3.5 py-3 text-left"
              >
                <Check round done={habit.done} />
                <span
                  className={`min-w-0 flex-1 truncate transition-colors duration-200 ${habit.done ? "text-muted" : ""}`}
                >
                  {habit.name}
                </span>
                {habit.streak > 0 && (
                  <span title="Дней подряд" className="text-sm font-bold text-glow tabular-nums">
                    {habit.streak} дн.
                  </span>
                )}
              </button>
              <button
                type="button"
                aria-label={`Действия: ${habit.name}`}
                title="Действия"
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  setMenu({ habit, at: { x: box.right - 264, y: box.bottom + 4 } });
                }}
                className="mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted transition group-hover:opacity-100 hover:bg-white/7 hover:text-foreground focus-visible:opacity-100 md:opacity-0"
              >
                <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <form onSubmit={add}>
        <input
          name="habit"
          aria-label="Новая привычка"
          placeholder="+ Добавить привычку"
          maxLength={60}
          autoComplete="off"
          enterKeyHint="done"
          className="w-full rounded-control bg-transparent px-3.5 py-3 outline-none transition-colors placeholder:text-muted hover:bg-white/5 focus:bg-white/6"
        />
      </form>

      {menu && (
        <Popover label={`Действия: ${menu.habit.name}`} at={menu.at} onClose={() => setMenu(null)}>
          <p className="px-3 pt-1.5 pb-1 text-sm text-muted">
            Подряд {menu.habit.streak}, рекорд {menu.habit.best}
          </p>
          <MenuItem
            selected={false}
            onSelect={() => {
              setRemoving(menu.habit);
              setMenu(null);
            }}
          >
            <Icon path={ICONS.trash} className="size-4.5 text-danger" />
            <span className="text-danger">Убрать</span>
          </MenuItem>
        </Popover>
      )}
      {removing && (
        <Modal title={`Убрать «${removing.name}»?`} onClose={() => setRemoving(null)}>
          <p className="mt-2 text-muted">Привычка исчезнет из списка вместе со стриком.</p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setRemoving(null)} className="btn flex-1 py-3">
              Оставить
            </button>
            <button
              type="button"
              onClick={() => {
                act("DELETE", `/api/habits/${removing.id}`, undefined, withoutHabit(removing.id));
                setRemoving(null);
              }}
              className="btn flex-1 py-3 text-danger"
            >
              Убрать
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
