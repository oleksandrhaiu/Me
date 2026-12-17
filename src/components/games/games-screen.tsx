"use client";

import Link from "next/link";
import { useState } from "react";
import { GameIcon } from "@/components/game-icon";
import { ProgressBar } from "@/components/progress-bar";
import { SplitScreen } from "@/components/shell/screen";
import { dayGoal } from "@/components/today/day-goal";
import { formatCountdown, formatDuration } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { EarlyDialog } from "./early-dialog";
import { GamesStats } from "./games-stats";
import { Launcher } from "./launcher";
import { StopButton } from "./stop-button";

/** Слева одно действие: играть, остановить или заработать. Справа статистика. */
export function GamesScreen() {
  const { gate, session, sleep } = useToday().state;

  return (
    // Закончилась игра — статистика загружается заново.
    <SplitScreen title="Игры" side={<GamesStats key={session?.id ?? "idle"} />}>
      {session ? (
        <Running />
      ) : gate.status === "LOCKED_SLEEP" && sleep.status === "failed" ? (
        <Message
          emoji="😴"
          title="Сон не отмечен, сегодня без игр"
          text="Так выбрано в настройках аккаунта"
        />
      ) : isLocked(gate.status) ? (
        <Locked />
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
    </SplitScreen>
  );
}

function Message({ emoji, title, text }: { emoji: string; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span aria-hidden className="text-7xl">
        {emoji}
      </span>
      <p className="mt-3 text-2xl font-extrabold text-balance">{title}</p>
      <p className="max-w-sm text-muted">{text}</p>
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
    <section aria-label="Идёт игра" className="flex w-full flex-col items-center gap-6 text-center">
      {game && (
        <>
          <span className="relative">
            <span aria-hidden className="absolute -inset-10 rounded-full bg-glow/20 blur-3xl" />
            <GameIcon name={game} className="relative size-28 rounded-3xl text-5xl" />
          </span>
          <p className="relative text-xl font-bold">{game}</p>
        </>
      )}
      <p className="text-7xl leading-none font-extrabold tabular-nums">{formatCountdown(left)}</p>
      <div className="w-full max-w-sm">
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

/** Игры ещё не заработаны: сколько осталось и куда идти. */
function Locked() {
  const { state } = useToday();
  const { points, emergency } = state;
  const { title, note, part, onlyWake } = dayGoal(state);
  const [early, setEarly] = useState(false);

  return (
    <section
      aria-label="Как открыть игры"
      className="flex w-full max-w-sm flex-col items-center gap-6 text-center"
    >
      <span aria-hidden className="text-7xl">
        {onlyWake ? "☀️" : "🎮"}
      </span>
      <div>
        <h2 className="text-3xl leading-tight font-extrabold text-balance">
          {title}
          {note.startsWith("и ") && ","} {note}
        </h2>
        {!onlyWake && (
          <p className="mt-2 text-muted">
            Очки дают дела, фокус и привычки. Одно очко — минута игры
          </p>
        )}
      </div>
      {!onlyWake && (
        <div className="w-full">
          <ProgressBar label="Очки за сегодня" value={part} className="bg-primary" />
          <p className="mt-2 text-sm font-bold tabular-nums">
            {points.total} <span className="font-normal text-muted">из {DAY_GOAL_POINTS}</span>
          </p>
        </div>
      )}
      <div className="flex flex-col items-center gap-2">
        <Link
          href={onlyWake ? "/sleep" : "/"}
          className="btn btn-primary rounded-full px-14 py-3.5 text-lg"
        >
          {onlyWake ? "К отметке" : "К делам"}
        </Link>
        {emergency.left > 0 && (
          <button
            type="button"
            onClick={() => setEarly(true)}
            className="rounded-lg px-4 py-2.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
          >
            Открыть раньше
          </button>
        )}
      </div>
      {early && <EarlyDialog onClose={() => setEarly(false)} />}
    </section>
  );
}
