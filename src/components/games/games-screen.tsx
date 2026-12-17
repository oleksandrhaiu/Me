"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PlotTitle } from "@/components/chart";
import { Dial, DialValue, Hero } from "@/components/dial";
import { GameIcon } from "@/components/game-icon";
import { Screen } from "@/components/shell/screen";
import { formatCountdown, formatDuration, formatPoints } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS, HABIT_POINTS, REWARD } from "@/lib/rules/points";
import { tasksOf } from "@/components/today/lists";
import { EarlyDialog } from "./early-dialog";
import { Launcher } from "./launcher";
import { GamesLayout } from "./layout";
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
    <GamesLayout
      hero={
        <Hero label="Игры сегодня">
          <Dial length={0}>
            <span aria-hidden className="text-6xl">
              {emoji}
            </span>
          </Dial>
          <div className="relative text-center">
            <p className="text-xl font-bold text-balance">{title}</p>
            <p className="mt-1 text-muted">{text}</p>
          </div>
        </Hero>
      }
    />
  );
}

function Running() {
  const { session, recentGames } = useToday().state;
  const now = useServerNow();
  if (!session) return null;
  const left = Math.max(0, Date.parse(session.endsAt) - now);

  return (
    <GamesLayout
      hero={
        <Hero label="Идёт игра">
          <Dial length={left / (session.plannedMinutes * 60_000)} lively>
            <DialValue>{formatCountdown(left)}</DialValue>
            <p className="text-sm text-muted">осталось</p>
          </Dial>
          {recentGames[0] && (
            <p className="relative flex items-center gap-3 text-lg font-bold">
              <GameIcon name={recentGames[0]} className="size-9" />
              {recentGames[0]}
            </p>
          )}
          <StopButton className="btn relative rounded-full px-12 py-3.5" />
        </Hero>
      }
    />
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
    <GamesLayout
      hero={
        <Hero label="Как открыть игры">
          <Dial length={points.total / DAY_GOAL_POINTS} ticks={DAY_GOAL_POINTS}>
            <DialValue>{String(points.total)}</DialValue>
            <p className="text-sm text-muted">из {DAY_GOAL_POINTS} очков</p>
          </Dial>
          <div className="relative text-center">
            <h2 className="text-xl leading-tight font-bold text-balance">
              {onlyWake
                ? "Осталось отметить подъём"
                : earned
                  ? "Любое дело откроет игры"
                  : `Ещё ${formatPoints(left)}, и можно играть`}
            </h2>
            <p className="mt-1 text-muted">Одно очко — минута игры</p>
          </div>
          {onlyWake && (
            <Link
              href="/sleep"
              className="btn btn-primary relative rounded-full px-12 py-3.5 text-lg shadow-lg shadow-primary/25"
            >
              К отметке
            </Link>
          )}
          {emergency.left > 0 && (
            <button
              type="button"
              onClick={() => setEarly(true)}
              className="relative rounded-lg px-3 py-1.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
            >
              Открыть раньше
            </button>
          )}
          {early && <EarlyDialog onClose={() => setEarly(false)} />}
        </Hero>
      }
    >
      {!onlyWake && (
        <section aria-label="Откуда взять очки" className="flex flex-col gap-2">
          <PlotTitle title="Откуда взять очки" />
          <ul className="-mx-3 flex flex-col">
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
              <Link href="/progress" className={WAY}>
                <Sign>🔁</Sign>
                <span className="flex-1">Привычка</span>
                <Price>+{HABIT_POINTS}</Price>
              </Link>
            </li>
          </ul>
        </section>
      )}
    </GamesLayout>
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
