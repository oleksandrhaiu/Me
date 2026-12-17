"use client";

import { useState, type FormEvent } from "react";
import { GameIcon } from "@/components/game-icon";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { formatDuration } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { GAMES, findGame } from "@/lib/games";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";

const STEP = 5;

/** Запуск игры на одном экране: что, сколько и кнопка. Игра обычно та же, что вчера. */
export function Launcher() {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const { remainingMinutes } = state.gate;
  const [game, setGame] = useState(state.recentGames[0] ?? "");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(60);
  // Остаток мог уменьшиться, пока экран открыт.
  const minutes = Math.min(picked, remainingMinutes);

  const { matchMinutes } = findGame(game);
  const matches = matchMinutes ? Math.floor(minutes / matchMinutes) : null;

  async function play(event: FormEvent) {
    event.preventDefault();
    await run("POST", "/api/session/start", { game, minutes });
  }

  const bank = state.mode === "weekend" ? state.weekendBankMinutes : 0;
  const least = Math.min(MIN_PLAY_MINUTES, remainingMinutes);

  return (
    <form
      onSubmit={play}
      aria-label="Запуск игры"
      className="flex w-full max-w-sm flex-col items-center gap-7 text-center"
    >
      <button
        type="button"
        aria-label={game ? `Игра: ${game}. Выбрать другую` : "Выбрать игру"}
        onClick={() => setPicking(true)}
        className="group flex max-w-full flex-col items-center gap-4 rounded-card p-2"
      >
        <span className="relative transition-transform group-hover:scale-105 group-active:scale-97">
          <span aria-hidden className="absolute -inset-10 rounded-full bg-primary/20 blur-3xl" />
          {game ? (
            <GameIcon name={game} className="relative size-28 rounded-3xl text-5xl" />
          ) : (
            <span className="relative grid size-28 place-items-center rounded-3xl bg-white/8 text-muted">
              <Icon path={ICONS.plus} className="size-10" />
            </span>
          )}
        </span>
        <span className="relative flex max-w-full items-center gap-1.5 text-lg font-bold">
          <span className="truncate">{game || "Выбери игру"}</span>
          <Icon path={ICONS.next} className="size-3.5 rotate-90 text-muted" />
        </span>
      </button>
      <p className="text-6xl leading-none font-extrabold tabular-nums">{formatDuration(minutes)}</p>
      <div className="w-full">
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
        {bank > 0 && (
          <p className="mt-1 text-sm text-muted">
            Вместе с банком выходных: {formatDuration(bank)}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!game || pending || state.focus.active !== null}
        className="btn btn-primary rounded-full px-14 py-3.5 text-lg shadow-lg shadow-primary/25"
      >
        {state.focus.active ? "Сначала заверши фокус" : pending ? "Запускаем…" : "Играть"}
      </button>
      {picking && (
        <GamePicker
          selected={game}
          onPick={(name) => {
            setGame(name);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </form>
  );
}

function GamePicker({
  selected,
  onPick,
  onClose,
}: {
  selected: string;
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const { recentGames } = useToday().state;
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const names = [...new Set([...recentGames, ...GAMES.map(({ name }) => name)])].filter((name) =>
    name.toLowerCase().includes(typed.toLowerCase()),
  );
  const isNew = typed && !names.some((name) => name.toLowerCase() === typed.toLowerCase());
  const options = isNew ? [typed, ...names] : names;

  return (
    <Modal title="Во что играем" onClose={onClose}>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          if (typed) onPick(options[0]);
        }}
        aria-label="Найти игру"
        placeholder="Найти или вписать свою"
        maxLength={60}
        className="field mt-4"
      />
      <ul className="-mx-2 mt-3 grid h-80 auto-rows-min grid-cols-3 gap-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
        {options.map((name) => (
          <li key={name}>
            <button
              type="button"
              aria-pressed={selected === name}
              onClick={() => onPick(name)}
              className={`flex size-full flex-col items-center gap-2 rounded-card px-2 py-3 text-center text-sm font-semibold transition active:scale-95 ${
                selected === name ? "bg-primary/22" : "hover:bg-white/5"
              }`}
            >
              <GameIcon name={name} className="size-12 text-2xl" />
              <span className="line-clamp-2 break-words">{name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
