"use client";

import { useState, type FormEvent } from "react";
import { DurationInput } from "@/components/duration-input";
import { GameIcon } from "@/components/game-icon";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { GAMES, findGame } from "@/lib/games";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";

const QUICK_MINUTES = [30, 60, 90];

/** Запуск игры на одном экране: что, сколько и кнопка. */
export function Launcher() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const { remainingMinutes } = state.gate;
  const [game, setGame] = useState(state.recentGames[0] ?? "");
  const [query, setQuery] = useState("");
  const [minutes, setMinutes] = useState<number | null>(Math.min(60, remainingMinutes));
  const [picked, setPicked] = useState(0);

  const typed = query.trim();
  const names = [...new Set([...state.recentGames, ...GAMES.map(({ name }) => name)])].filter(
    (name) => name.toLowerCase().includes(typed.toLowerCase()),
  );
  const isNew = typed && !names.some((name) => name.toLowerCase() === typed.toLowerCase());
  const options = isNew ? [typed, ...names] : names;

  const { matchMinutes } = findGame(game);
  const matches = matchMinutes && minutes ? Math.floor(minutes / matchMinutes) : null;
  const fits =
    minutes !== null &&
    minutes >= Math.min(MIN_PLAY_MINUTES, remainingMinutes) &&
    minutes <= remainingMinutes;
  const quick = [...new Set([...QUICK_MINUTES.filter((item) => item < remainingMinutes), remainingMinutes])];

  const note =
    minutes === null
      ? "Например: 90 мин, 1,5 ч или 1 ч 30 мин"
      : minutes > remainingMinutes
        ? `Доступно ${formatDuration(remainingMinutes)}`
        : !fits
          ? `Минимум ${formatDuration(MIN_PLAY_MINUTES)}`
          : matches === 0
            ? `Матч идёт около ${formatDuration(matchMinutes!)}, можно не успеть`
            : matches !== null
              ? `Хватит примерно на ${matches} ${matches === 1 ? "матч" : matches < 5 ? "матча" : "матчей"}`
              : null;

  async function play(event: FormEvent) {
    event.preventDefault();
    await run("POST", "/api/session/start", { game, minutes });
  }

  return (
    <form onSubmit={play} aria-label="Запуск игры" className="card flex flex-col gap-5 p-5">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Найти игру"
        placeholder="Найти игру или вписать свою"
        maxLength={60}
        className="field"
      />
      <ul className="pane -mx-1 grid max-h-72 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1 overflow-y-auto p-1">
        {options.map((name) => (
          <li key={name}>
            <button
              type="button"
              aria-pressed={game === name}
              onClick={() => setGame(name)}
              className={`flex size-full flex-col items-center gap-1.5 rounded-control p-2 text-center text-xs font-semibold transition-colors active:scale-95 ${
                game === name ? "bg-primary/20 ring-2 ring-primary" : "hover:bg-white/5"
              }`}
            >
              <GameIcon name={name} />
              <span className="line-clamp-2 break-words">{name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          {quick.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={minutes === item}
              onClick={() => {
                setMinutes(item);
                setPicked(picked + 1);
              }}
              className={`btn flex-1 px-1 text-sm ${minutes === item ? "btn-primary" : ""}`}
            >
              {formatDuration(item)}
            </button>
          ))}
          <DurationInput
            // Быстрый выбор подставляет в поле новое значение.
            key={picked}
            label="Своё время игры"
            defaultMinutes={minutes ?? 0}
            onMinutes={setMinutes}
            className="field w-24 flex-none text-center "
          />
        </div>
        {note && (
          <p className={`text-sm ${fits && matches !== 0 ? "text-muted" : "text-glow"}`}>{note}</p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!game || !fits || pending || state.focus.active !== null}
        className="btn btn-primary py-3 text-lg"
      >
        {state.focus.active
          ? "Сначала заверши фокус"
          : pending
            ? "Запускаем…"
            : game
              ? `Играть ${formatDuration(minutes ?? 0)}`
              : "Выбери игру"}
      </button>
    </form>
  );
}
