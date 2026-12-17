"use client";

import { useState, type FormEvent } from "react";
import { GameIcon } from "@/components/game-icon";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { GAMES, findGame } from "@/lib/games";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";
import { Balance } from "./balance";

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

  const least = Math.min(MIN_PLAY_MINUTES, remainingMinutes);

  return (
    <form
      onSubmit={play}
      aria-label="Запуск игры"
      className="grid grid-cols-1 items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      {/* На телефоне сначала время и кнопка: игра обычно та же, что вчера. */}
      <section aria-label="Игры" className="flex flex-col gap-4 max-lg:order-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Найти игру"
          placeholder="Найти игру или вписать свою"
          maxLength={60}
          className="field"
        />
        <ul className="-mx-2 grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1">
          {options.map((name) => (
            <li key={name}>
              <button
                type="button"
                aria-pressed={game === name}
                onClick={() => setGame(name)}
                className={`flex size-full flex-col items-center gap-2 rounded-card px-2 py-3 text-center text-sm font-semibold transition active:scale-95 ${
                  game === name ? "bg-primary/22" : "hover:bg-white/5"
                }`}
              >
                <GameIcon name={name} className="size-14 rounded-2xl text-2xl" />
                <span className="line-clamp-2 break-words">{name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-10 lg:sticky lg:top-0">
        <section aria-label="Сколько играть" className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            {game && <GameIcon name={game} className="size-14 rounded-2xl text-2xl" />}
            <div className="min-w-0">
              <p className="truncate font-bold">{game || "Выбери игру"}</p>
              <p className="text-3xl leading-tight font-extrabold tabular-nums">
                {formatDuration(minutes)}
              </p>
            </div>
          </div>
          <div>
            <input
              type="range"
              aria-label="Время игры"
              aria-valuetext={formatDuration(minutes)}
              min={least}
              max={remainingMinutes}
              value={minutes}
              onChange={(event) => {
                const value = Number(event.target.value);
                // Края доступны точно, между ними шаг в пять минут.
                setPicked(
                  value >= remainingMinutes
                    ? remainingMinutes
                    : Math.max(least, Math.round(value / STEP) * STEP),
                );
              }}
              onKeyDown={(event) => {
                const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
                if (!by) return;
                event.preventDefault();
                const next = (Math.round(minutes / STEP) + by) * STEP;
                setPicked(Math.min(remainingMinutes, Math.max(least, next)));
              }}
              style={{
                backgroundSize: `${remainingMinutes > least ? ((minutes - least) / (remainingMinutes - least)) * 100 : 100}% 100%`,
              }}
              className="slider"
            />
            <p className={`mt-2 text-sm ${matches === 0 ? "text-glow" : "text-muted"}`}>
              {matches === 0
                ? `Матч идёт около ${formatDuration(matchMinutes!)}, можно не успеть`
                : matches !== null
                  ? `Хватит примерно на ${matches} ${matches === 1 ? "матч" : matches < 5 ? "матча" : "матчей"}`
                  : `Доступно ${formatDuration(remainingMinutes)}`}
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={!game || pending || state.focus.active !== null}
            className="btn btn-primary rounded-full py-3.5 text-lg"
          >
            {state.focus.active
              ? "Сначала заверши фокус"
              : pending
                ? "Запускаем…"
                : game
                  ? `Играть ${formatDuration(minutes)}`
                  : "Выбери игру"}
          </button>
        </section>
        <Balance />
      </div>
    </form>
  );
}
