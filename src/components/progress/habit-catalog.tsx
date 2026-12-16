"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { ShareButton } from "@/components/people/share-button";
import { formatDuration } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { withHabit, withoutHabit } from "@/lib/rules/optimistic";
import type { TodayHabit } from "@/lib/today/types";

export function HabitCatalog() {
  const { state, act } = useToday();
  const [removing, setRemoving] = useState<TodayHabit | null>(null);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name")).trim();
    if (!name) return;
    const id = crypto.randomUUID();
    act("POST", "/api/habits", { id, name }, withHabit(id, name));
    form.reset();
  }

  function remove(habit: TodayHabit) {
    act("DELETE", `/api/habits/${habit.id}`, undefined, withoutHabit(habit.id));
    setRemoving(null);
  }

  return (
    <section aria-label="Привычки" className="card flex flex-col gap-3 p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-bold">Привычки</h2>
        <p className="text-sm text-muted">Банк выходных: {formatDuration(state.weekendBankMinutes)}</p>
      </div>
      <form onSubmit={add}>
        <input
          name="name"
          aria-label="Новая привычка"
          placeholder="+ Добавить привычку"
          maxLength={60}
          autoComplete="off"
          enterKeyHint="done"
          className="field"
        />
      </form>
      <ul className="-mx-2">
        <AnimatePresence initial={false}>
          {state.habits.map((habit) => (
            <motion.li
              key={habit.id}
              layout="position"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -24, transition: { duration: 0.15 } }}
              className="flex items-center gap-3 rounded-control px-2 py-2 transition-colors hover:bg-white/5"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{habit.name}</p>
                <p className="text-sm text-muted">
                  Стрик <span className="font-mono text-foreground">{habit.streak}</span>
                  {" · рекорд "}
                  <span className="font-mono text-foreground">{habit.best}</span>
                </p>
              </div>
              <ShareButton item={{ kind: "habit", id: habit.id }} label={`Поделиться: ${habit.name}`} />
              <button
                type="button"
                aria-label={`Убрать привычку «${habit.name}»`}
                onClick={() => setRemoving(habit)}
                className="btn bg-transparent px-3 text-sm text-muted"
              >
                Убрать
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <p className="text-sm text-muted">
        Все привычки за день — плюс к времени игр в выходные.
      </p>

      {removing && (
        <Modal title={`Убрать «${removing.name}»?`} onClose={() => setRemoving(null)}>
          <p className="mt-2 text-muted">Привычка исчезнет из списка вместе со стриком.</p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setRemoving(null)} className="btn flex-1 py-3">
              Оставить
            </button>
            <button
              type="button"
              onClick={() => remove(removing)}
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
