"use client";

import { useState, type FormEvent } from "react";
import { Dial, DialValue, Hero } from "@/components/dial";
import { GameIcon } from "@/components/game-icon";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { GAMES, findGame } from "@/lib/games";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";
import { GamesLayout } from "./layout";

const STEP = 5;

/** Запуск игры на одном экране: что, сколько и кнопка. */
export function Launcher() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const { remainingMinutes } = state.gate;
  const [game, setGame] = useState(state.recentGames[0] ?? "");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(60);
  // Остаток мог уменьшиться, пока экран открыт.
  const minutes = Math.min(picked, remainingMinutes);

  const typed = query.trim();
  const names = [...new Set([...state.recentGames, ...GAMES.map(({ name }) => name)])].filter(
    (name) => name.toLowerCase().includes(typed.toLowerCase()),
  );
  const isNew = typed && !names.some((name) => name.toLowerCase() === typed.toLowerCase());
  const options = isNew ? [typed, ...names] : names;

  const { matchMinutes } = findGame(game);
  const matches = matchMinutes ? Math.floor(minutes / matchMinutes) : null;
  async function play(event: FormEvent) {
    event.preventDefault();
    await run("POST", "/api/session/start", { game, minutes });
  }

  return (
    <form onSubmit={play} aria-label="Запуск игры">
      <GamesLayout
        hero={
          <Hero label="Сколько играть">
            <Dial
              length={minutes / remainingMinutes}
              slider={{
                label: "Время игры",
                text: formatDuration(minutes),
                value: minutes,
                min: Math.min(MIN_PLAY_MINUTES, remainingMinutes),
                max: remainingMinutes,
                step: STEP,
                onChange: setPicked,
              }}
            >
              <DialValue>{formatDuration(minutes)}</DialValue>
              <p className="text-sm text-muted tabular-nums">
                из {formatDuration(remainingMinutes)}
              </p>
            </Dial>
            <div className="relative flex max-w-full flex-col items-center gap-1 text-center">
              {game && (
                <p className="flex max-w-full items-center gap-3 text-lg font-bold">
                  <GameIcon name={game} className="size-9" />
                  <span className="min-w-0 truncate">{game}</span>
                </p>
              )}
              {matches !== null && (
                <p className={`text-sm ${matches === 0 ? "text-glow" : "text-muted"}`}>
                  {matches === 0
                    ? `Матч идёт около ${formatDuration(matchMinutes!)}, можно не успеть`
                    : `Хватит примерно на ${matches} ${matches === 1 ? "матч" : matches < 5 ? "матча" : "матчей"}`}
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={!game || pending || state.focus.active !== null}
              className="btn btn-primary relative rounded-full px-12 py-3.5 text-lg shadow-lg shadow-primary/25"
            >
              {state.focus.active
                ? "Сначала заверши фокус"
                : pending
                  ? "Запускаем…"
                  : game
                    ? `Играть ${formatDuration(minutes)}`
                    : "Выбери игру"}
            </button>
          </Hero>
        }
      >
        <section aria-label="Игры" className="flex flex-col gap-3">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Найти игру"
            placeholder="Найти игру или вписать свою"
            maxLength={60}
            className="field"
          />
          <ul className="-mx-1 grid max-h-80 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin]">
            {options.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  aria-pressed={game === name}
                  onClick={() => setGame(name)}
                  className={`flex size-full flex-col items-center gap-1.5 rounded-control p-2 text-center text-xs font-semibold transition-colors active:scale-95 ${
                    game === name ? "bg-primary/25" : "hover:bg-white/5"
                  }`}
                >
                  <GameIcon name={name} />
                  <span className="line-clamp-2 break-words">{name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </GamesLayout>
    </form>
  );
}
