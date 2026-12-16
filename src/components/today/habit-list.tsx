"use client";

import Link from "next/link";
import { useToday } from "./today-provider";
import { Check } from "./check";

export function HabitList() {
  const { state, act } = useToday();
  const { habits } = state;
  const done = habits.filter((habit) => habit.done).length;

  return (
    <section aria-label="Привычки" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4 px-3.5">
        <h2 className="font-bold">Привычки</h2>
        {habits.length > 0 && (
          <p className="font-mono text-sm text-muted tabular-nums">
            {done}/{habits.length}
          </p>
        )}
      </div>
      {habits.length === 0 ? (
        <Link
          href="/progress"
          className="rounded-control px-3.5 py-3 text-muted transition-colors hover:bg-white/5 hover:text-foreground"
        >
          + Добавь первую привычку в «Прогрессе»
        </Link>
      ) : (
        <ul className="grid gap-x-2 sm:grid-cols-2">
          {habits.map((habit) => (
            <li key={habit.id}>
              <button
                type="button"
                aria-pressed={habit.done}
                onClick={() =>
                  act("POST", `/api/habits/${habit.id}/check`, { done: !habit.done })
                }
                className="group/check flex w-full items-center gap-3 rounded-control px-3.5 py-3 text-left transition-[background-color,transform] duration-150 hover:bg-white/5 active:scale-[0.98]"
              >
                <Check round done={habit.done} />
                <span
                  className={`min-w-0 flex-1 truncate transition-colors duration-200 ${habit.done ? "text-muted" : ""}`}
                >
                  {habit.name}
                </span>
                {habit.streak > 0 && (
                  <span title="Стрик, дней подряд" className="font-mono text-xs font-bold text-glow">
                    {habit.streak} дн.
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
