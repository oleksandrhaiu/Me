"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MIN_SLOTS, isLocked, type GateStatus } from "@/lib/rules/gate";
import type { TodayState } from "@/lib/today/types";
import { formatCountdown } from "./format";
import { LockedDialog } from "./locked-dialog";
import { playSound, unlockAudio } from "./sounds";
import { useServerNow, useToday, useAction } from "./today-provider";

const VIEW: Record<GateStatus, { label: string; tone: string }> = {
  LOCKED_SLEEP: { label: "Шлюз закрыт", tone: "text-danger" },
  LOCKED_TASKS: { label: "Шлюз закрыт", tone: "text-danger" },
  UNLOCKED: { label: "Шлюз открыт", tone: "text-success" },
  PENALTY: { label: "Штрафной режим", tone: "text-glow" },
  IN_SESSION: { label: "Идёт игра", tone: "text-glow" },
  OVERRIDDEN: { label: "Открыт экстренно", tone: "text-glow" },
  REST: { label: "Больничный", tone: "text-primary" },
  EXHAUSTED: { label: "Лимит исчерпан", tone: "text-muted" },
};

function hint({ gate, sleep, tasks }: TodayState): string {
  switch (gate.status) {
    case "UNLOCKED":
      return gate.remainingMinutes < gate.limitMinutes
        ? `Остаток из ${gate.limitMinutes} мин`
        : "Сон в порядке, задачи закрыты. Ты это заслужил";
    case "PENALTY":
      return "Сон сорвался, поэтому сегодня короткий сеанс";
    case "IN_SESSION":
      return "Время идёт, даже если закрыть приложение";
    case "OVERRIDDEN":
      return "Цена уже уплачена: стрик задач и часть банка";
    case "REST":
      return gate.limitMinutes > 0 ? "Отдыхай, поправляйся" : "Отдыхай, сегодня без игр";
    case "EXHAUSTED":
      return "На сегодня всё. Завтра будет новый банк";
    case "LOCKED_SLEEP":
      return sleep.status === "failed" ? "Сон сорвался, сегодня без игр" : "Сначала отметь подъём";
    case "LOCKED_TASKS": {
      const open = tasks.items.filter((task) => !task.done).length;
      if (tasks.items.length >= MIN_SLOTS) {
        // Задачи уже отмечены на экране, а сервер ещё не подтвердил.
        return open > 0 ? `Осталось закрыть задач: ${open}` : "Открываем…";
      }
      return tasks.canEdit
        ? `Запланируй минимум ${MIN_SLOTS} задачи`
        : `До фиксации списка не набралось ${MIN_SLOTS} задач`;
    }
  }
}

const RADIUS = 46;
const LENGTH = 2 * Math.PI * RADIUS;

export function GatePanel() {
  const { state } = useToday();
  const router = useRouter();
  const now = useServerNow();
  const { run, pending, error } = useAction();
  const [refused, setRefused] = useState(false);
  const { gate, session } = state;
  const { label, tone } = VIEW[gate.status];
  const locked = isLocked(gate.status);

  const left = session ? Math.max(0, Date.parse(session.endsAt) - now) : 0;
  const fraction = session
    ? left / (session.plannedMinutes * 60_000)
    : gate.limitMinutes > 0
      ? gate.remainingMinutes / gate.limitMinutes
      : 0;

  function start() {
    if (locked) {
      unlockAudio();
      playSound("warning");
      setRefused(true);
      return;
    }
    void run("POST", "/api/session/start");
  }

  async function stop() {
    // Экран прогресса показывает сыгранное время, его копия устарела.
    if (await run("POST", "/api/session/stop")) router.refresh();
  }

  return (
    <section
      aria-label="Игровой шлюз"
      className="card relative flex flex-col gap-4 overflow-hidden p-4 md:overflow-visible md:rounded-none md:border-0 md:bg-transparent md:p-0"
    >
      <div
        aria-hidden
        className={`pointer-events-none absolute -top-10 left-0 size-44 rounded-full bg-current opacity-15 blur-3xl transition-colors duration-700 md:left-1/2 md:size-64 md:-translate-x-1/2 ${tone}`}
      />
      <div className="relative flex items-center gap-4 md:flex-col md:gap-5 md:pt-2 md:text-center">
        <div className={`relative size-28 shrink-0 transition-colors duration-500 md:size-48 ${tone}`}>
          <svg aria-hidden viewBox="0 0 100 100" className="size-full -rotate-90">
            <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="4" className="stroke-white/8" />
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={LENGTH}
              strokeDashoffset={LENGTH * (1 - fraction)}
              opacity={fraction > 0 ? 1 : 0}
              style={{
                transition: session
                  ? "stroke-dashoffset 1s linear"
                  : "stroke-dashoffset 700ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 300ms",
              }}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={locked ? "locked" : session ? "session" : "minutes"}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                className="text-center font-mono font-bold text-foreground tabular-nums"
              >
                {locked ? (
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className={`mx-auto size-10 md:size-14 ${tone}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M8 11V7.5a4 4 0 0 1 8 0V11M6.5 11h11A1.5 1.5 0 0 1 19 12.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11Zm5.5 3.5v2" />
                  </svg>
                ) : session ? (
                  <span className="text-xl md:text-3xl">{formatCountdown(left)}</span>
                ) : (
                  <>
                    <span className="text-3xl md:text-5xl">{gate.remainingMinutes}</span>
                    <span className="block font-sans text-xs text-muted md:text-sm">минут</span>
                  </>
                )}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
        <div className="min-w-0">
          <p className={`text-lg font-bold transition-colors duration-500 ${tone}`}>{label}</p>
          <p className="mt-1 text-sm text-muted">{hint(state)}</p>
        </div>
      </div>

      {session ? (
        <button type="button" disabled={pending} onClick={stop} className="btn relative w-full py-3">
          {pending ? "Завершаем…" : "Завершить"}
        </button>
      ) : (
        (locked || gate.remainingMinutes > 0) && (
          <button
            type="button"
            disabled={pending}
            onClick={start}
            className={`btn relative w-full py-3 ${locked ? "text-muted" : "btn-success"}`}
          >
            {pending ? "Запускаем…" : "Начать сессию"}
          </button>
        )
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      {refused && locked && (
        <LockedDialog hint={hint(state)} onClose={() => setRefused(false)} />
      )}
    </section>
  );
}
