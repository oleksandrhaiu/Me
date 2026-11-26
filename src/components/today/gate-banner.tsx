"use client";

import { useState } from "react";
import { MIN_SLOTS, isLocked, type GateStatus } from "@/lib/rules/gate";
import type { TodayState } from "@/lib/today/types";
import { formatCountdown } from "./format";
import { LockedDialog } from "./locked-dialog";
import { playSound, unlockAudio } from "./sounds";
import { useServerNow, useToday } from "./today-provider";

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
    case "LOCKED_TASKS":
      if (tasks.items.length >= MIN_SLOTS) {
        return `Осталось закрыть задач: ${tasks.items.filter((task) => !task.done).length}`;
      }
      return tasks.canEdit
        ? `Запланируй минимум ${MIN_SLOTS} задачи`
        : `До фиксации списка не набралось ${MIN_SLOTS} задач`;
  }
}

export function GateBanner() {
  const { state, pending, send } = useToday();
  const now = useServerNow();
  const [refused, setRefused] = useState(false);
  const { gate, session } = state;
  const { label, tone } = VIEW[gate.status];
  const locked = isLocked(gate.status);

  function start() {
    if (locked) {
      unlockAudio();
      playSound("warning");
      setRefused(true);
      return;
    }
    void send("POST", "/api/session/start");
  }

  return (
    <section aria-label="Игровой шлюз" className="card relative overflow-hidden p-6">
      <div
        aria-hidden
        className={`absolute -top-16 -right-12 size-48 rounded-full bg-current opacity-15 blur-3xl ${tone}`}
      />
      <p className={`text-sm font-bold ${tone}`}>{label}</p>
      <p className="mt-1 font-mono text-5xl font-bold tabular-nums">
        {session ? (
          formatCountdown(Date.parse(session.endsAt) - now)
        ) : (
          <>
            {gate.remainingMinutes}
            <span className="ml-2 font-sans text-lg text-muted">мин</span>
          </>
        )}
      </p>
      <p className="mt-3 text-muted">{hint(state)}</p>

      {session ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => send("POST", "/api/session/stop")}
          className="mt-5 w-full rounded-control bg-white/10 px-4 py-4 text-lg font-bold transition active:scale-[0.98] disabled:opacity-60"
        >
          Завершить
        </button>
      ) : (
        (locked || gate.remainingMinutes > 0) && (
          <button
            type="button"
            disabled={pending}
            onClick={start}
            className={`mt-5 w-full rounded-control px-4 py-4 text-lg font-bold transition active:scale-[0.98] disabled:opacity-60 ${
              locked ? "bg-white/5 text-muted" : "bg-success text-background"
            }`}
          >
            Начать сессию
          </button>
        )
      )}

      {refused && locked && (
        <LockedDialog hint={hint(state)} onClose={() => setRefused(false)} />
      )}
    </section>
  );
}
