"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { DAY_GOAL_POINTS, MAX_UNTIMED_POINTS } from "@/lib/rules/points";
import { dayGoal } from "./day-goal";
import { formatDuration } from "./format";
import { useToday } from "./today-provider";

/** День, за который уже поздравили. */
const SEEN = "me:day-done";
const RADIUS = 20;

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

/** Цель дня в углу: кольцо наполняется очками, по нажатию видно, откуда они. */
export function DayWidget({ shifted }: { shifted: boolean }) {
  const { state } = useToday();
  const { dayDate, points, gate, sleep, mode, session } = state;
  const { left, canPlay, title, note, part } = dayGoal(state);
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState<string | null>(null);
  // На сервере считаем, что поздравили: иначе окошко мигнёт при загрузке.
  const seen = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(SEEN),
    () => dayDate,
  );
  if (mode === "sick" || session) return null;

  const ready = left === 0 && canPlay;
  const cheer = ready && seen !== dayDate && closed !== dayDate;

  function carryOn() {
    localStorage.setItem(SEEN, dayDate);
    setClosed(dayDate);
  }

  return (
    <aside
      aria-label="Цель дня"
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      className={`fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 flex w-72 flex-col items-end gap-2 transition-[right] duration-240 ease-out pointer-events-none md:right-6 md:bottom-6 ${
        shifted ? "xl:right-[calc(28rem+1.5rem)]" : ""
      }`}
    >
      <AnimatePresence mode="popLayout">
        {(cheer || open) && (
          <motion.div
            key={cheer ? "cheer" : "details"}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
            className={`pointer-events-auto w-full rounded-card bg-raised p-5 ${
              ready ? "shadow-[0_0_3rem] shadow-success/25" : "shadow-2xl shadow-black/60"
            }`}
          >
            {cheer ? (
              <div role="status">
                <p className="text-lg leading-tight font-bold">Поздравляю, база на сегодня есть</p>
                <p className="mt-2 text-sm text-muted">
                  Можно играть {formatDuration(gate.remainingMinutes)}.
                  {gate.limitMinutes < gate.capMinutes &&
                    " Сделаешь ещё дело — времени станет больше."}
                </p>
                <div className="mt-4 flex gap-2">
                  <Link
                    href="/games"
                    onClick={carryOn}
                    className="btn btn-success flex-1 text-center"
                  >
                    Играть
                  </Link>
                  <button type="button" onClick={carryOn} className="btn flex-1">
                    Продолжить
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="flex items-baseline justify-between font-bold">
                  Очки за сегодня
                  <span className="tabular-nums">
                    {points.total}
                    <span className="font-normal text-muted"> из {DAY_GOAL_POINTS}</span>
                  </span>
                </p>
                <dl className="mt-3 flex flex-col gap-2 text-sm">
                  {(
                    [
                      ["Дела", points.tasks],
                      ["Фокус", points.focus],
                      ["Привычки", points.habits],
                    ] as const
                  ).map(([name, value]) => (
                    <div key={name} className="flex justify-between">
                      <dt className="text-muted">{name}</dt>
                      <dd className="font-bold tabular-nums">{value}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between">
                    <dt className="text-muted">Подъём</dt>
                    <dd className="font-bold">
                      {sleep.status === "pending" ? (
                        <Link href="/sleep" className="text-primary hover:underline">
                          Отметить
                        </Link>
                      ) : sleep.status === "ok" ? (
                        "вовремя"
                      ) : (
                        "не по графику"
                      )}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  {points.untimedCapped
                    ? `За дела без таймера больше ${MAX_UNTIMED_POINTS} не дают. Дальше очки даёт фокус.`
                    : gate.capMinutes > 0
                      ? `Одно очко — минута игры, сегодня до ${formatDuration(gate.capMinutes)}.`
                      : "Сегодня без игр, но стрик продлится."}
                </p>
                {canPlay && (
                  <Link href="/games" className="btn btn-success mt-4 block text-center">
                    Играть
                  </Link>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      {!cheer && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`pointer-events-auto flex items-center gap-3 rounded-full bg-raised py-2 pr-5 pl-2 text-left transition hover:brightness-110 active:scale-97 ${
            ready
              ? "shadow-[0_0_2.25rem] shadow-success/40"
              : "shadow-[0_0_2.25rem] shadow-primary/35"
          }`}
        >
          <span className="relative grid size-12 place-items-center">
            <svg
              aria-hidden
              viewBox="0 0 48 48"
              className="absolute inset-0 -rotate-90"
              fill="none"
              strokeWidth="4"
            >
              <circle cx="24" cy="24" r={RADIUS} className="stroke-white/10" />
              <circle
                cx="24"
                cy="24"
                r={RADIUS}
                pathLength="1"
                strokeLinecap="round"
                strokeDasharray={`${part} 1`}
                opacity={part > 0 ? 1 : 0}
                className={`transition-[stroke-dasharray] duration-500 ease-out ${left === 0 ? "stroke-success" : "stroke-primary"}`}
              />
            </svg>
            {left === 0 ? (
              <Icon path={ICONS.check} className="size-5 text-success [stroke-width:2.4]" />
            ) : (
              <motion.span
                key={points.total}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                className="text-sm font-bold tabular-nums"
              >
                {points.total}
              </motion.span>
            )}
          </span>
          <span className="leading-tight">
            <span className="block font-bold">{title}</span>
            <span className="block text-sm text-muted">{note}</span>
          </span>
        </button>
      )}
    </aside>
  );
}
