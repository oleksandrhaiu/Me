"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import { isLocked } from "@/lib/rules/gate";
import { MIN_FOCUS_MINUTES } from "@/lib/rules/points";
import type { TodayState } from "@/lib/today/types";
import { formatCountdown, formatDuration } from "./format";
import { LockedDialog } from "./locked-dialog";
import { useAction, useServerNow, useToday } from "./today-provider";
import { UrgeDialog } from "./urge-dialog";

// Каталог игр с иконками тяжёлый, а нужен редко: грузим его отдельно от первого экрана.
const loadPlayDialog = () => import("./play-dialog");
const PlayDialog = dynamic(() => loadPlayDialog().then((module) => module.PlayDialog));
const GameIcon = dynamic(() => import("@/components/game-icon").then((module) => module.GameIcon), {
  loading: () => <span className="size-7" />,
});
const PRELOAD_MS = 2000;

function hint({ gate, sleep, points }: TodayState): string {
  const more = gate.capMinutes - gate.limitMinutes;
  const canEarn = more > 0 ? `Можно заработать ещё ${formatDuration(more)}` : "Это максимум на сегодня";
  switch (gate.status) {
    case "UNLOCKED":
    case "PENALTY":
      return canEarn;
    case "IN_SESSION":
      return "Таймер идёт, даже если закрыть приложение";
    case "OVERRIDDEN":
      return "Открыто раньше времени";
    case "REST":
      return gate.limitMinutes > 0 ? "Отдыхай, поправляйся" : "Отдыхай, сегодня без игр";
    case "EXHAUSTED":
      return more > 0 ? canEarn : "На сегодня хватит";
    case "LOCKED_SLEEP":
      return sleep.status === "failed" ? "Сон сорвался, сегодня без игр" : "Сначала отметь подъём";
    case "LOCKED_TASKS": {
      const left = MIN_FOCUS_MINUTES - points.focusMinutes;
      return left > 0
        ? `Появятся после ${formatDuration(left)} фокуса`
        : "Заверши дело, и появится время";
    }
  }
}

/** Игры — приятное дополнение к сделанным делам и ограничитель времени. */
export function GamesPanel() {
  const { state } = useToday();
  const router = useRouter();
  const now = useServerNow();
  const { run, pending, error } = useAction();
  const [dialog, setDialog] = useState<"play" | "early" | "urge" | null>(null);
  const { gate, points, session } = state;
  const locked = isLocked(gate.status);

  // Окно подгружается заранее в тишине, поэтому открывается без ожидания.
  useEffect(() => {
    const timer = setTimeout(() => void loadPlayDialog().catch(() => {}), PRELOAD_MS);
    return () => clearTimeout(timer);
  }, []);

  const left = session ? Math.max(0, Date.parse(session.endsAt) - now) : 0;
  const fraction = session
    ? left / (session.plannedMinutes * 60_000)
    : gate.status === "LOCKED_TASKS"
      ? Math.min(1, points.focusMinutes / MIN_FOCUS_MINUTES)
      : gate.capMinutes > 0
        ? gate.remainingMinutes / gate.capMinutes
        : 0;

  async function stop() {
    // Экран прогресса показывает сыгранное время, его копия устарела.
    if (await run("POST", "/api/session/stop")) router.refresh();
  }

  return (
    <section aria-label="Игры" className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-bold">
          {session && state.recentGames[0] && (
            <GameIcon name={state.recentGames[0]} className="size-7" />
          )}
          {session ? "Идёт игра" : "Игры"}
        </h2>
        <p className="font-mono text-lg font-bold tabular-nums">
          {session ? (
            <span className="text-glow">{formatCountdown(left)}</span>
          ) : (
            !locked && formatDuration(gate.remainingMinutes)
          )}
        </p>
      </div>
      <ProgressBar
        label={locked ? "До открытия игр" : "Осталось времени"}
        value={fraction}
        className={session ? "bg-glow" : locked ? "bg-primary" : "bg-success"}
      />
      <p className="text-sm text-muted">{hint(state)}</p>

      {session ? (
        <button type="button" disabled={pending} onClick={stop} className="btn">
          {pending ? "Завершаем…" : "Завершить"}
        </button>
      ) : gate.status === "LOCKED_TASKS" ? (
        <Link href="/focus" className="btn text-center">
          Начать фокус
        </Link>
      ) : (
        !locked &&
        gate.remainingMinutes > 0 && (
          <button type="button" onClick={() => setDialog("play")} className="btn">
            Играть
          </button>
        )
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!session && (
        <p className="flex justify-between gap-3 text-xs font-bold text-muted">
          <button
            type="button"
            onClick={() => setDialog("urge")}
            className="transition-colors hover:text-foreground"
          >
            Тянет играть?
          </button>
          {locked && (
            <button
              type="button"
              onClick={() => setDialog("early")}
              className="transition-colors hover:text-foreground"
            >
              Открыть раньше
            </button>
          )}
        </p>
      )}

      {dialog === "play" && <PlayDialog onClose={() => setDialog(null)} />}
      {dialog === "urge" && <UrgeDialog onClose={() => setDialog(null)} />}
      {dialog === "early" && locked && (
        <LockedDialog hint={hint(state)} onClose={() => setDialog(null)} />
      )}
    </section>
  );
}
