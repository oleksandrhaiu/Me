"use client";

import Link from "next/link";
import { useToday } from "./today-provider";

export function HabitsRow() {
  const { state, pending, send } = useToday();
  const { habits } = state;
  const done = habits.filter((habit) => habit.done).length;

  return (
    <section aria-label="Привычки" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4 px-2">
        <h2 className="text-lg font-bold">Привычки</h2>
        {habits.length > 0 && (
          <p className="font-mono text-sm text-muted tabular-nums">
            {done}/{habits.length}
          </p>
        )}
      </div>
      {habits.length === 0 ? (
        <Link href="/progress" className="card p-4 text-muted">
          Добавь первую привычку в «Прогрессе»
        </Link>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {habits.map((habit) => (
            <li key={habit.id}>
              <button
                type="button"
                aria-pressed={habit.done}
                disabled={pending}
                onClick={() => send("POST", `/api/habits/${habit.id}/check`, { done: !habit.done })}
                className={`rounded-control border px-4 py-2.5 font-semibold transition active:scale-95 ${
                  habit.done
                    ? "border-success/40 bg-success/15 text-success"
                    : "border-white/10 bg-surface/70"
                }`}
              >
                {habit.done && "✓ "}
                {habit.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
