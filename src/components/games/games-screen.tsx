"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PlotTitle } from "@/components/chart";
import { GameIcon } from "@/components/game-icon";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/shell/screen";
import { formatCountdown, formatDuration, formatPoints } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS, HABIT_POINTS, REWARD } from "@/lib/rules/points";
import { tasksOf } from "@/components/today/lists";
import { Balance } from "./balance";
import { EarlyDialog } from "./early-dialog";
import { Launcher } from "./launcher";

import { StopButton } from "./stop-button";

const MAX_HINTS = 4;
const WAY =
  "flex items-center gap-3 rounded-control px-3 py-2.5 font-semibold transition-colors hover:bg-white/5";

/** Игры: идёт таймер, можно запустить или видно, что осталось сделать. */
export function GamesScreen() {
  const { gate, session, sleep } = useToday().state;

  return (
    <Screen title="Игры">
      {session ? (
        <Running />
      ) : gate.status === "LOCKED_SLEEP" && sleep.status === "failed" ? (
        <Message
          emoji="😴"
          title="Сон не отмечен, сегодня без игр"
          text="Так выбрано в настройках аккаунта"
        />
      ) : isLocked(gate.status) ? (
        <Steps />
      ) : gate.remainingMinutes > 0 ? (
        <Launcher />
      ) : gate.status === "REST" ? (
        <Message emoji="🤒" title="Сегодня отдых" text="Поправляйся" />
      ) : (
        <Message
          emoji="🌙"
          title="На сегодня всё"
          text={
            gate.capMinutes > gate.limitMinutes
              ? `Сделай ещё дел, можно добавить до ${formatDuration(gate.capMinutes - gate.limitMinutes)}`
              : "Лимит сыгран. Завтра начнём заново"
          }
        />
      )}
    </Screen>
  );
}

function Message({ emoji, title, text }: { emoji: string; title: string; text: string }) {
  return (
    <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex items-center gap-5 py-4">
        <span aria-hidden className="text-6xl">
          {emoji}
        </span>
        <div>
          <p className="text-2xl font-extrabold text-balance">{title}</p>
          <p className="mt-1 text-muted">{text}</p>
        </div>
      </div>
      <Balance />
    </div>
  );
}

function Running() {
  const { session, recentGames } = useToday().state;
  const now = useServerNow();
  if (!session) return null;
  const left = Math.max(0, Date.parse(session.endsAt) - now);
  const game = recentGames[0];

  return (
    <section
      aria-label="Идёт игра"
      className="flex flex-col items-center gap-6 py-10 text-center md:py-16"
    >
      {game && (
        <>
          <span className="relative">
            <span aria-hidden className="absolute -inset-10 rounded-full bg-glow/20 blur-3xl" />
            <GameIcon name={game} className="relative size-28 rounded-3xl text-5xl" />
          </span>
          <p className="relative text-xl font-bold">{game}</p>
        </>
      )}
      <p className="text-7xl leading-none font-extrabold tabular-nums md:text-8xl">
        {formatCountdown(left)}
      </p>
      <div className="w-full max-w-md">
        <ProgressBar
          label="Осталось времени"
          value={left / (session.plannedMinutes * 60_000)}
          className="bg-glow"
        />
      </div>
      <StopButton className="btn rounded-full px-12 py-3.5" />
    </section>
  );
}

/** Что сделать, чтобы открыть игры: сколько очков есть, свои дела и цены. */
function Steps() {
  const { state, openTask, setList } = useToday();
  const { sleep, points, emergency, grace } = state;
  const [early, setEarly] = useState(false);
  const left = DAY_GOAL_POINTS - points.total;
  const earned = grace.target === "slots" || left <= 0;
  const unmarked = sleep.status === "pending";
  const onlyWake = earned && unmarked;
  const tasks = tasksOf("today", state.tasks, state.dayDate)
    .filter((task) => !task.done)
    .toSorted((a, b) => REWARD[b.difficulty].bonus - REWARD[a.difficulty].bonus)
    .slice(0, MAX_HINTS);

  return (
    <div className="flex flex-col gap-10">
      <section aria-label="Как открыть игры" className="flex flex-col gap-4">
        <div>
          <h2 className="text-3xl leading-tight font-extrabold text-balance">
            {onlyWake
              ? "Осталось отметить подъём"
              : earned
                ? "Любое дело откроет игры"
                : `Ещё ${formatPoints(left)}, и можно играть`}
          </h2>
          <p className="mt-1 text-muted">Одно очко — минута игры</p>
        </div>
        <div className="flex items-center gap-4">
          <div
            role="progressbar"
            aria-label="Очки за сегодня"
            aria-valuenow={Math.min(points.total, DAY_GOAL_POINTS)}
            aria-valuemin={0}
            aria-valuemax={DAY_GOAL_POINTS}
            className="h-4 flex-1 overflow-hidden rounded-full bg-white/8"
          >
            <div
              style={{ width: `${Math.min(1, points.total / DAY_GOAL_POINTS) * 100}%` }}
              className="h-full rounded-full bg-linear-to-r from-primary to-glow transition-[width] duration-500"
            />
          </div>
          <p className="font-bold tabular-nums">
            {points.total} <span className="font-normal text-muted">из {DAY_GOAL_POINTS}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          {onlyWake && (
            <Link href="/sleep" className="btn btn-primary rounded-full px-8 py-3">
              К отметке
            </Link>
          )}
          {emergency.left > 0 && (
            <button
              type="button"
              onClick={() => setEarly(true)}
              className="-mx-2 rounded-lg px-2 py-1.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
            >
              Открыть раньше
            </button>
          )}
        </div>
        {early && <EarlyDialog onClose={() => setEarly(false)} />}
      </section>
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {!onlyWake && (
          <section aria-label="Откуда взять очки" className="flex flex-col gap-2">
            <PlotTitle title="Откуда взять очки" />
            <ul className="-mx-3 flex flex-col [&>li]:row-line">
              {unmarked && (
                <li>
                  <Link href="/sleep" className={WAY}>
                    <Sign>☀️</Sign>
                    <span className="flex-1">Отметить подъём</span>
                    <span className="text-sm text-glow">обязательно</span>
                  </Link>
                </li>
              )}
              {tasks.map((task) => (
                <li key={task.id}>
                  <Link
                    href="/"
                    onClick={() => {
                      setList("today");
                      openTask(task.id);
                    }}
                    className={WAY}
                  >
                    <Box />
                    <span className="min-w-0 flex-1 truncate">{task.title}</span>
                    <Price>+{REWARD[task.difficulty].bonus}</Price>
                  </Link>
                </li>
              ))}
              {tasks.length === 0 && (
                <li>
                  <Link href="/" className={WAY}>
                    <Box />
                    <span className="flex-1">Сделать дело</span>
                    <Price>
                      +{REWARD.easy.bonus}…{REWARD.hard.bonus}
                    </Price>
                  </Link>
                </li>
              )}
              <li>
                <Link href="/focus" className={WAY}>
                  <Sign>⏱️</Sign>
                  <span className="flex-1">Час в фокусе</span>
                  <Price>
                    +{60 * REWARD.easy.rate}…{60 * REWARD.hard.rate}
                  </Price>
                </Link>
              </li>
              <li>
                <Link href="/" className={WAY}>
                  <Sign>🔁</Sign>
                  <span className="flex-1">Привычка</span>
                  <Price>+{HABIT_POINTS}</Price>
                </Link>
              </li>
            </ul>
          </section>
        )}
        <Balance />
      </div>
    </div>
  );
}

const Sign = ({ children }: { children: ReactNode }) => (
  <span aria-hidden className="w-5.5 shrink-0 text-center">
    {children}
  </span>
);

const Box = () => (
  <span aria-hidden className="mx-0.5 size-4.5 shrink-0 rounded-md border-2 border-white/30" />
);

const Price = ({ children }: { children: ReactNode }) => (
  <span className="text-sm font-bold text-success tabular-nums">{children}</span>
);
