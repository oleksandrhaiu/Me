"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { GameIcon } from "@/components/game-icon";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/shell/screen";
import { formatCountdown, formatDuration, formatPoints } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS, HABIT_POINTS, REWARD } from "@/lib/rules/points";
import { tasksOf } from "@/components/today/lists";
import { EarlyDialog } from "./early-dialog";
import { GamePath } from "./game-path";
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
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        {session ? (
          <Running />
        ) : gate.status === "LOCKED_SLEEP" && sleep.status === "failed" ? (
          <Message title="Сон не отмечен, сегодня без игр" text="Так выбрано в настройках аккаунта" />
        ) : isLocked(gate.status) ? (
          <Steps />
        ) : gate.remainingMinutes > 0 ? (
          <Launcher />
        ) : (
          <Message
            title={gate.status === "REST" ? "Сегодня отдых" : "На сегодня всё"}
            text={
              gate.status === "REST"
                ? "Поправляйся"
                : gate.capMinutes > gate.limitMinutes
                  ? `Сделай ещё дел, можно добавить до ${formatDuration(gate.capMinutes - gate.limitMinutes)}`
                  : "Лимит сыгран. Завтра начнём заново"
            }
          />
        )}
        <Balance />
      </div>
    </Screen>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <section className="card p-8 text-center">
      <p className="text-lg font-bold">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </section>
  );
}

function Running() {
  const { session, recentGames } = useToday().state;
  const now = useServerNow();
  if (!session) return null;
  const left = Math.max(0, Date.parse(session.endsAt) - now);

  return (
    <section aria-label="Идёт игра" className="card flex flex-col items-center gap-5 p-8">
      {recentGames[0] && (
        <p className="flex items-center gap-3 font-bold">
          <GameIcon name={recentGames[0]} className="size-9" />
          {recentGames[0]}
        </p>
      )}
      <p className="font-mono text-6xl font-bold text-glow tabular-nums">{formatCountdown(left)}</p>
      <div className="w-full max-w-sm">
        <ProgressBar
          label="Осталось времени"
          value={left / (session.plannedMinutes * 60_000)}
          className="bg-glow"
        />
      </div>
      <StopButton className="btn w-full max-w-sm py-3" />
    </section>
  );
}

/** Что сделать, чтобы открыть игры: дорожка, свои дела и цены. */
function Steps() {
  const { state, openTask, setList } = useToday();
  const { sleep, points, emergency, grace } = state;
  const [early, setEarly] = useState(false);
  const left = DAY_GOAL_POINTS - points.total;
  const earned = grace.target === "slots" || left <= 0;
  const onlyWake = earned && sleep.status === "pending";
  const tasks = tasksOf("today", state.tasks, state.dayDate)
    .filter((task) => !task.done)
    .toSorted((a, b) => REWARD[b.difficulty].bonus - REWARD[a.difficulty].bonus)
    .slice(0, MAX_HINTS);

  return (
    <section aria-label="Как открыть игры" className="card flex flex-col gap-7 p-6 md:p-8">
      <div>
        <h2 className="text-2xl leading-tight font-bold">
          {onlyWake
            ? "Осталось отметить подъём"
            : earned
              ? "Любое дело откроет игры"
              : `Ещё ${formatPoints(left)}, и можно играть`}
        </h2>
        <p className="mt-1 text-muted">Одно очко — минута игры</p>
      </div>
      <GamePath />
      {onlyWake ? (
        <Link href="/sleep" className="btn btn-primary self-start">
          К отметке
        </Link>
      ) : (
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-bold text-muted">Откуда взять очки</h3>
          <ul className="-mx-3 flex flex-col">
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
                  <span aria-hidden className="mx-0.5 size-4.5 shrink-0 rounded-md border-2 border-white/30" />
                  <span className="min-w-0 flex-1 truncate">{task.title}</span>
                  <Price>+{REWARD[task.difficulty].bonus}</Price>
                </Link>
              </li>
            ))}
            {tasks.length === 0 && (
              <li>
                <Link href="/" className={WAY}>
                  <span aria-hidden className="mx-0.5 size-4.5 shrink-0 rounded-md border-2 border-white/30" />
                  <span className="flex-1">Сделать дело</span>
                  <Price>
                    +{REWARD.easy.bonus}…{REWARD.hard.bonus}
                  </Price>
                </Link>
              </li>
            )}
            <li>
              <Link href="/focus" className={WAY}>
                <span aria-hidden>⏱️</span>
                <span className="flex-1">Час в фокусе</span>
                <Price>
                  +{60 * REWARD.easy.rate}…{60 * REWARD.hard.rate}
                </Price>
              </Link>
            </li>
            <li>
              <Link href="/progress" className={WAY}>
                <span aria-hidden>🔁</span>
                <span className="flex-1">Привычка</span>
                <Price>+{HABIT_POINTS}</Price>
              </Link>
            </li>
          </ul>
          {sleep.status === "pending" && (
            <p className="mt-2 text-sm text-glow">И не забудь отметить подъём</p>
          )}
        </div>
      )}
      {emergency.left > 0 && (
        <button
          type="button"
          onClick={() => setEarly(true)}
          className="self-start text-sm font-bold text-muted transition-colors hover:text-foreground"
        >
          Открыть раньше
        </button>
      )}
      {early && <EarlyDialog onClose={() => setEarly(false)} />}
    </section>
  );
}

const Price = ({ children }: { children: ReactNode }) => (
  <span className="font-mono text-sm font-bold text-success tabular-nums">{children}</span>
);

/** Сколько есть, сколько сыграно и откуда взялось. */
function Balance() {
  const { gate, points, mode, weekendBankMinutes } = useToday().state;
  const rows: [string, number][] = [
    ["Дела", points.tasks],
    ["Фокус", points.focus],
    ["Привычки", points.habits],
  ];

  return (
    <section aria-label="Время игр" className="card flex flex-col gap-4 p-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-bold">Доступно</h2>
        <p className="text-2xl font-bold text-success tabular-nums">
          {formatDuration(gate.remainingMinutes)}
        </p>
      </div>
      <ProgressBar
        label="Доступно от дневного лимита"
        value={gate.capMinutes > 0 ? gate.remainingMinutes / gate.capMinutes : 0}
      />
      <dl className="flex flex-col gap-1.5 text-sm">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between">
            <dt className="text-muted">{name}</dt>
            <dd className="font-mono tabular-nums">+{value}</dd>
          </div>
        ))}
        {mode === "weekend" && weekendBankMinutes > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted">Банк выходных</dt>
            <dd className="font-mono tabular-nums">+{weekendBankMinutes}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-white/5 pt-1.5">
          <dt className="text-muted">Сыграно</dt>
          <dd className="tabular-nums">
            {formatDuration(Math.max(0, gate.limitMinutes - gate.remainingMinutes))}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Максимум на сегодня</dt>
          <dd className="tabular-nums">{formatDuration(gate.capMinutes)}</dd>
        </div>
      </dl>
    </section>
  );
}
