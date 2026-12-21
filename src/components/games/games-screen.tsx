"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { useState } from "react";
import { GameCover, GameGlow } from "@/components/game-icon";
import { ProgressBar } from "@/components/progress-bar";
import { SplitScreen } from "@/components/shell/screen";
import { dayGoal } from "@/components/today/day-goal";
import { formatCountdown, formatDuration } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { EarlyDialog } from "./early-dialog";
import { gameTitle } from "@/lib/games";
import { GamesStats } from "./games-stats";
import { Launcher } from "./launcher";
import { StopButton } from "./stop-button";
import { Icon, ICONS } from "@/components/icon";

/** Слева одно действие: играть, остановить или заработать. Справа статистика. */
export function GamesScreen() {
  const { gate, session, sleep, prefs } = useToday().state;

  return (
    // Закончилась игра — статистика загружается заново.

    // Закончилась игра — статистика загружается заново.
    <SplitScreen title={t("Игры")} side={<GamesStats key={session?.id ?? "idle"} />}>
      {session ? (
        <Running />
      ) : prefs.pointsMode === "tasks" ? (
        <Message
          icon={ICONS.pause}
          title={t("Игры выключены")}
          text={t("Включить их можно в настройках, в разделе «Очки и игры»")}
        />
      ) : gate.status === "LOCKED_SLEEP" && sleep.status === "failed" ? (
        <Message
          icon={ICONS.tired}
          title={t("Сон не отмечен, сегодня без игр")}
          text={t("Так выбрано в настройках аккаунта")}
        />
      ) : isLocked(gate.status) ? (
        <Locked />
      ) : gate.remainingMinutes > 0 ? (
        <Launcher />
      ) : gate.status === "REST" ? (
        <Message icon={ICONS.sick} title={t("Сегодня отдых")} text={t("Поправляйся")} />
      ) : (
        <Message
          icon={ICONS.moon}
          title={t("На сегодня всё")}
          text={
            gate.capMinutes > gate.limitMinutes
              ? t(
                  "Сделай ещё задачи, можно добавить до {0}",
                  formatDuration(gate.capMinutes - gate.limitMinutes),
                )
              : t("Лимит сыгран. Завтра начнём заново")
          }
        />
      )}
    </SplitScreen>
  );
}

/** Крупный значок в мягком круге: вместо эмодзи, одинаково на всех системах. */
function BigMark({ path }: { path: string }) {
  return (
    <span className="grid size-24 place-items-center rounded-full bg-primary/12 text-primary">
      <Icon path={path} className="size-11 [stroke-width:1.3]" />
    </span>
  );
}

function Message({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <BigMark path={icon} />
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
    <section
      aria-label={t("Идёт игра")}
      className="flex w-full flex-col items-center gap-6 text-center"
    >
      {game && (
        <>
          <GameGlow name={game} />
          <GameCover name={game} className="w-44 shadow-2xl shadow-black/60" />
          <p className="relative text-xl font-bold">{gameTitle(game)}</p>
        </>
      )}
      <p className="relative text-7xl leading-none font-extrabold tabular-nums">
        {formatCountdown(left)}
      </p>
      <div className="relative w-full max-w-sm">
        <ProgressBar
          label={t("Осталось времени")}
          value={left / (session.plannedMinutes * 60_000)}
          className="magma-bar"
        />
      </div>
      <StopButton className="btn relative rounded-full px-12 py-3.5" />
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
      aria-label={t("Как открыть игры")}
      className="flex w-full max-w-sm flex-col items-center gap-6 text-center"
    >
      <BigMark path={onlyWake ? ICONS.sun : ICONS.gamepad} />
      <div>
        <h2 className="text-3xl leading-tight font-extrabold text-balance">
          {title}
          {note.startsWith(t("и ")) && ","} {note}
        </h2>
        {!onlyWake && (
          <p className="mt-2 text-muted">
            {t(
              "Очки дают задачи, фокус и привычки. Одно очко — {0} игры",
              formatDuration(state.minutesPerPoint),
            )}
          </p>
        )}
      </div>
      {!onlyWake && (
        <div className="w-full">
          <ProgressBar label={t("Очки за сегодня")} value={part} className="magma-bar" />
          <p className="mt-2 text-sm font-bold tabular-nums">
            {points.total}{" "}
            <span className="font-normal text-muted">{t("из {0}", DAY_GOAL_POINTS)}</span>
          </p>
        </div>
      )}
      <div className="flex flex-col items-center gap-2">
        <Link
          href={onlyWake ? "/sleep" : "/"}
          className="btn btn-primary rounded-full px-14 py-3.5 text-lg"
        >
          {onlyWake ? t("К отметке") : t("К задачам")}
        </Link>
        {emergency.left > 0 && (
          <button
            type="button"
            onClick={() => setEarly(true)}
            className="rounded-lg px-4 py-2.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
          >
            {t("Открыть раньше")}
          </button>
        )}
      </div>
      {early && <EarlyDialog onClose={() => setEarly(false)} />}
    </section>
  );
}
