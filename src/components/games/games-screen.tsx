"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { GameIcon } from "@/components/game-icon";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/shell/screen";
import { formatCountdown, formatDuration } from "@/components/today/format";
import { SessionReview } from "@/components/today/session-review";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { MIN_FOCUS_MINUTES } from "@/lib/rules/points";
import { EarlyDialog } from "./early-dialog";
import { Launcher } from "./launcher";
import { StopButton } from "./stop-button";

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
        <div className="flex flex-col gap-6">
          <SessionReview />
          <Balance />
        </div>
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

function Step({ done, title, children }: { done: boolean; title: string; children?: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span
        aria-label={done ? "Готово" : "Ещё нет"}
        role="img"
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-sm font-bold ${
          done ? "bg-success text-background" : "border-2 border-white/20"
        }`}
      >
        {done && "✓"}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className={done ? "text-muted" : "font-bold"}>{title}</p>
        {children}
      </div>
    </li>
  );
}

function Steps() {
  const { sleep, points, grace, emergency } = useToday().state;
  const [early, setEarly] = useState(false);
  const slept = sleep.status !== "pending";
  const focused = grace.target === "slots" || points.focusMinutes >= MIN_FOCUS_MINUTES;

  return (
    <section aria-label="Как открыть игры" className="card flex flex-col gap-6 p-6">
      <h2 className="text-lg font-bold">Чтобы поиграть сегодня</h2>
      <ol className="flex flex-col gap-5">
        <Step done={slept} title="Отметить подъём">
          {!slept && (
            <Link href="/sleep" className="btn self-start">
              К отметке
            </Link>
          )}
        </Step>
        <Step done={focused} title={`Поработать в фокусе ${formatDuration(MIN_FOCUS_MINUTES)}`}>
          {!focused && (
            <>
              <ProgressBar
                label="Фокус за день"
                value={points.focusMinutes / MIN_FOCUS_MINUTES}
                className="bg-primary"
              />
              <Link href="/focus" className="btn btn-primary self-start">
                {points.focusMinutes > 0
                  ? `Продолжить, ещё ${formatDuration(MIN_FOCUS_MINUTES - points.focusMinutes)}`
                  : "Начать фокус"}
              </Link>
            </>
          )}
        </Step>
      </ol>
      <p className="text-sm text-muted">
        Потом каждое очко за дела — это минута игры. Накоплено: {points.total}
      </p>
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
        <p className="font-mono text-2xl font-bold text-success tabular-nums">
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
          <dd className="font-mono tabular-nums">
            {formatDuration(Math.max(0, gate.limitMinutes - gate.remainingMinutes))}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Максимум на сегодня</dt>
          <dd className="font-mono tabular-nums">{formatDuration(gate.capMinutes)}</dd>
        </div>
      </dl>
    </section>
  );
}
