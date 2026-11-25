"use client";

import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { useToday } from "@/components/today/today-provider";
import type { TodayHabit } from "@/lib/today/types";

export function HabitCatalog() {
  const { state, error, pending, send } = useToday();
  const [removing, setRemoving] = useState<TodayHabit | null>(null);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await send("POST", "/api/habits", { name: new FormData(form).get("name") })) form.reset();
  }

  async function remove(habit: TodayHabit) {
    await send("DELETE", `/api/habits/${habit.id}`);
    setRemoving(null);
  }

  return (
    <section aria-label="Привычки" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4 px-2">
        <h2 className="text-lg font-bold">Привычки</h2>
        <p className="text-sm text-muted">Банк выходного дня: {state.weekendBankMinutes} мин</p>
      </div>
      {error && (
        <p role="alert" className="card px-4 py-3 text-danger">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {state.habits.map((habit) => (
          <li key={habit.id} className="card flex items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">{habit.name}</p>
              <p className="text-sm text-muted">
                Стрик <span className="font-mono text-foreground">{habit.streak}</span>
                {" · рекорд "}
                <span className="font-mono text-foreground">{habit.best}</span>
              </p>
            </div>
            <button
              type="button"
              aria-label={`Убрать привычку «${habit.name}»`}
              disabled={pending}
              onClick={() => setRemoving(habit)}
              className="rounded-control bg-white/5 px-4 py-2 text-sm font-bold text-muted"
            >
              Убрать
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="card flex gap-3 p-4">
        <input
          name="name"
          aria-label="Новая привычка"
          placeholder="Новая привычка"
          maxLength={60}
          autoComplete="off"
          required
          className="min-w-0 flex-1 rounded-control border border-white/10 bg-background/60 px-4 py-3 outline-none focus-visible:border-primary"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-control bg-primary px-4 py-2 font-bold text-background disabled:opacity-60"
        >
          Добавить
        </button>
      </form>
      <p className="px-2 text-sm text-muted">
        Отметь за день все привычки, и в банк выходного дня добавятся минуты.
      </p>

      {removing && (
        <Modal title={`Убрать «${removing.name}»?`} onClose={() => setRemoving(null)}>
          <p className="mt-2 text-muted">Привычка исчезнет из списка вместе со стриком.</p>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={() => setRemoving(null)}
              className="flex-1 rounded-control bg-white/10 px-4 py-3 font-bold"
            >
              Оставить
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => remove(removing)}
              className="flex-1 rounded-control px-4 py-3 font-bold text-danger"
            >
              Убрать
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
